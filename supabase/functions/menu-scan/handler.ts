// Menu Scan: one to three photos of a menu, as the dishes printed on it. The
// phone sends JPEGs it has already resized; they're only passed to Claude and
// never stored. Each page is read on its own, all at the same time, so three
// pages take about as long as one, and a page that can't be read can be named.
//
// However many pages, a scan is one AI action, and only when at least one page
// could be read: a photo that isn't a menu, or is too blurry, costs nothing.
//
// Claude reads and estimates. Which three dishes to show is worked out on the
// phone (core/menuScan.ts), so nothing about the person is sent here. `tags`
// only asks what's in each dish, for someone who eats a certain way.

import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { menuPageSpec } from '../_shared/core/aiSchemas.ts';
import { dishesOnPage, joinPages, MENU_MAX_PAGES, type MenuPageRead, type MenuScan } from '../_shared/core/menuScan.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { isUsableJpeg } from '../_shared/image.ts';
import { AI_CALL_LIMITS, MENU_SCAN_SYSTEM, menuScanContent } from '../_shared/prompts.ts';

export interface MenuScanDeps {
  authenticate(req: Request): Promise<Caller | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

export async function handleMenuScan(req: Request, deps: MenuScanDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const images: string[] = Array.isArray(body.pages) && body.pages.every(isUsableJpeg) ? body.pages : [];
  if (images.length === 0 || images.length > MENU_MAX_PAGES) return json({ error: 'bad_image' }, 400);
  const ctx = callerContext(caller, body.tz, deps.nowMs());
  const lang = aiLanguage(body.lang);

  async function readPage(image: string, i: number): Promise<MenuPageRead> {
    const result = await callStructured({
      lang: aiLanguage(body.lang),
      api: deps.claude,
      model: deps.model,
      spec: menuPageSpec,
      system: MENU_SCAN_SYSTEM,
      content: menuScanContent({ imageBase64: image, page: i + 1, pages: images.length, tags: body.tags === true, lang }),
      ...AI_CALL_LIMITS.menu_scan,
    });
    return result.ok ? dishesOnPage(result.value, i + 1) : { status: 'failed', dishes: [] };
  }

  // Set when no page could be read, to say why.
  let unread: MenuScan | null = null;
  const outcome = await runCountedAiAction<MenuScan>({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'menu_scan',
    track: deps.track(caller),
    call: async () => {
      const scan = joinPages(await Promise.all(images.map(readPage)));
      if (scan.status === 'ok') return { ok: true, value: scan, attempts: 1, model: deps.model };
      unread = scan;
      return { ok: false, failures: [], attempts: 1 };
    },
  });

  switch (outcome.status) {
    case 'ok':
      return json({ status: 'ok', pages: outcome.value.pages, dishes: outcome.value.dishes });
    case 'limit':
      return json({ status: 'limit', scope: outcome.scope });
    case 'fallback':
      return json({ status: (unread as MenuScan | null)?.status ?? 'failed' });
  }
}

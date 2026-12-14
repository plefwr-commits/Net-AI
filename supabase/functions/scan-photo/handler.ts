// Photo scan: one AI action. The phone sends a JPEG it has already resized to
// at most 1024 px; the image is only passed to Claude and never stored. When
// Claude is unsure, the app shows the top 3 guesses and a search box; it never
// logs a guess without the user's tap.

import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { photoScanSpec } from '../_shared/core/aiSchemas.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { isUsableJpeg } from '../_shared/image.ts';
import { AI_CALL_LIMITS, PHOTO_SCAN_SYSTEM, photoScanContent } from '../_shared/prompts.ts';

export interface ScanPhotoDeps {
  authenticate(req: Request): Promise<Caller | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

export { isUsableJpeg, MAX_IMAGE_BASE64_CHARS } from '../_shared/image.ts';

export async function handleScanPhoto(req: Request, deps: ScanPhotoDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  if (!isUsableJpeg(body.image_base64)) return json({ error: 'bad_image' }, 400);
  const image = body.image_base64;
  const ctx = callerContext(caller, body.tz, deps.nowMs());

  const outcome = await runCountedAiAction({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'photo_scan',
    track: deps.track(caller),
    call: () =>
      callStructured({
        lang: aiLanguage(body.lang),
        api: deps.claude,
        model: deps.model,
        spec: photoScanSpec,
        system: PHOTO_SCAN_SYSTEM,
        content: photoScanContent(image),
        ...AI_CALL_LIMITS.photo_scan,
      }),
  });

  switch (outcome.status) {
    case 'ok':
      return json({ status: 'ok', confident: outcome.value.confident, guesses: outcome.value.guesses });
    case 'limit':
      return json({ status: 'limit', scope: outcome.scope });
    case 'fallback':
      return json({ status: 'fallback' });
  }
}

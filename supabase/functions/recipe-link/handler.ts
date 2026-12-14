// Recipe from a link (Stage 38): a link to a recipe post, video or page (or its
// caption, pasted) turned into a recipe to cook, protein first, with power-ups
// that add more. One counted AI action.
//
// 1. Find the link in what was sent and refuse anything that isn't a public web
//    address. Open it (redirects only to public addresses), read its recipe
//    data, caption or words; for TikTok and YouTube also their official preview.
// 2. Nothing to read: say so (no AI action), and the phone asks for the caption.
// 3. Claude reads it. Past the limit or on a failure, a page that publishes its
//    own recipe and nutrition is shown as it is.
// Nothing sent or read is stored.

import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { recipeLinkSpec } from '../_shared/core/aiSchemas.ts';
import type { EatingStyle } from '../_shared/core/personal.ts';
import {
  cleanPasted,
  EMPTY_READ,
  findLink,
  hasSomething,
  isPublicHost,
  linkRecipeFromAi,
  type LinkSite,
  oembedUrl,
  pageFallback,
  type PageRead,
  type ParsedLink,
  parseLink,
  parseOembed,
  readPage,
  type RecipeSource,
  siteOf,
  sourceText,
} from '../_shared/core/recipeLink.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { AI_CALL_LIMITS, RECIPE_LINK_SYSTEM, recipeLinkContent } from '../_shared/prompts.ts';

export interface FetchedPage {
  /** Where it ended up after redirects. */
  finalUrl: string;
  contentType: string;
  body: string;
}

export interface RecipeLinkDeps {
  authenticate(req: Request): Promise<Caller | null>;
  /** Their eating style, and whether they're pregnant or breastfeeding. */
  loadEater(userId: string): Promise<{ eating: EatingStyle | null; gentle: boolean } | null>;
  /** Opens a public web address (following redirects only to public ones). Null when it can't be read. */
  fetchPage(url: string): Promise<FetchedPage | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

/** Pasted words this short around a link are just the link ("Look! https://..."). */
const CAPTION_MIN = 40;

async function quietly<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch {
    return null;
  }
}

async function readLink(link: ParsedLink, deps: RecipeLinkDeps): Promise<{ at: ParsedLink; site: LinkSite; read: PageRead }> {
  const page = await quietly(() => deps.fetchPage(link.href));
  const landed = page ? parseLink(page.finalUrl) : null;
  const at = landed && isPublicHost(landed.host) ? landed : link;
  const site = siteOf(at.host);
  let read = page && /html|xml|text\/plain/i.test(page.contentType) ? readPage(page.body, site) : EMPTY_READ;
  const preview = oembedUrl(site, at.href);
  if (preview) {
    const o = parseOembed((await quietly(() => deps.fetchPage(preview)))?.body ?? null);
    // A video's caption is its preview's title.
    read = { ...read, description: o.title ?? read.description, author: o.author ?? read.author };
  }
  return { at, site, read };
}

export async function handleRecipeLink(req: Request, deps: RecipeLinkDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const pasted = cleanPasted(body.text);
  const sentLink = body.url === undefined ? null : parseLink(findLink(body.url));
  if (body.url !== undefined && (!sentLink || !isPublicHost(sentLink.host))) return json({ error: 'bad_link' }, 400);
  // A pasted link with hardly any words around it is read like a link.
  const linkInText = !sentLink && pasted ? parseLink(findLink(pasted)) : null;
  const link = sentLink ?? (linkInText && isPublicHost(linkInText.host) ? linkInText : null);
  const caption = pasted && (!link || pasted.replace(/\bhttps?:\/\/\S+/gi, '').trim().length >= CAPTION_MIN) ? pasted : null;
  if (!link && !caption) return json({ error: 'bad_request' }, 400);

  let site: LinkSite = link ? siteOf(link.host) : 'web';
  let read: PageRead = EMPTY_READ;
  let at = link;
  if (link && !caption) {
    ({ at, site, read } = await readLink(link, deps));
    if (!hasSomething(read)) return json({ status: 'unreadable', site });
  }
  const source: RecipeSource | null = at ? { site, url: at.href, author: read.author } : null;
  const ctx = callerContext(caller, body.tz, deps.nowMs());
  const eater = await quietly(() => deps.loadEater(caller.userId));

  const outcome = await runCountedAiAction({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'recipe_link',
    track: deps.track(caller),
    call: () =>
      callStructured({
        lang: aiLanguage(body.lang),
        api: deps.claude,
        model: deps.model,
        spec: recipeLinkSpec,
        system: RECIPE_LINK_SYSTEM,
        content: recipeLinkContent(sourceText(site, read, caption), eater?.eating ?? null, eater?.gentle === true),
        ...AI_CALL_LIMITS.recipe_link,
      }),
  });

  if (outcome.status === 'ok') {
    const recipe = linkRecipeFromAi(outcome.value, source);
    return json(recipe ? { status: 'ok', recipe } : { status: 'not_food' });
  }
  // The page's own recipe, when it publishes one with its numbers.
  const fallback = pageFallback(read, source);
  if (outcome.status === 'limit') return json(fallback ? { status: 'ok', recipe: fallback, limit: outcome.scope } : { status: 'limit', scope: outcome.scope });
  return json(fallback ? { status: 'ok', recipe: fallback } : { status: 'failed' });
}

// Edge Function entry: POST { tz, url } or { tz, text } (or both: a link and its caption).

import { handleRecipeLink } from './handler.ts';
import { authenticate, claudeApi, fetchPublicPage, loadEater, model, serverTrack, usageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleRecipeLink(req, {
    authenticate,
    loadEater,
    fetchPage: fetchPublicPage,
    usage: usageStore(),
    claude: claudeApi(),
    model: model('text'),
    track: serverTrack,
    nowMs: () => Date.now(),
  }),
);

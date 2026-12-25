// Edge Function entry: POST { tz, lang, place }.

import { handleEatingOut } from './handler.ts';
import { authenticate, claudeApi, loadEating, model, serverTrack, usageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleEatingOut(req, {
    authenticate,
    loadEating,
    usage: usageStore(),
    claude: claudeApi(),
    model: model('text'),
    track: serverTrack,
    nowMs: () => Date.now(),
  }),
);

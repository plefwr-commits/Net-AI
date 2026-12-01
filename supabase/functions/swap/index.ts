// Edge Function entry: POST { tz, craving }.

import { handleSwap } from './handler.ts';
import { authenticate, claudeApi, loadEating, model, serverTrack, swapStore, usageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleSwap(req, {
    authenticate,
    usage: usageStore(),
    swaps: swapStore(),
    claude: claudeApi(),
    model: model('text'),
    track: serverTrack,
    nowMs: () => Date.now(),
    loadEating,
  }),
);

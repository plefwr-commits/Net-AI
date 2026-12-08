// Edge Function entry: POST { tz, text }.

import { handleVoiceLog } from './handler.ts';
import { authenticate, claudeApi, model, serverTrack, usageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleVoiceLog(req, {
    authenticate,
    usage: usageStore(),
    claude: claudeApi(),
    model: model('text'),
    track: serverTrack,
    nowMs: () => Date.now(),
  }),
);

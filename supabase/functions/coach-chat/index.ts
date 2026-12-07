// Edge Function entry: POST { tz, messages: [{ role, text }], context }.

import { handleCoachChat } from './handler.ts';
import { authenticate, claudeApi, loadProfile, model, serverTrack, usageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleCoachChat(req, {
    authenticate,
    loadProfile,
    usage: usageStore(),
    claude: claudeApi(),
    model: model('text'),
    track: serverTrack,
    nowMs: () => Date.now(),
  }),
);

// Edge Function entry: POST { tz, minutes, place, focus, note }.

import { handleWorkoutIdeas } from './handler.ts';
import { authenticate, claudeApi, loadProfile, model, serverTrack, usageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleWorkoutIdeas(req, {
    authenticate,
    loadProfile,
    usage: usageStore(),
    claude: claudeApi(),
    model: model('text'),
    track: serverTrack,
    nowMs: () => Date.now(),
  }),
);

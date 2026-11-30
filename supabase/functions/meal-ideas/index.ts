// Edge Function entry: POST { tz, meal, eaten_kcal, eaten_protein_g, workout_bonus_kcal }.

import { handleMealIdeas } from './handler.ts';
import { authenticate, claudeApi, loadProfile, model, serverTrack, usageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleMealIdeas(req, {
    authenticate,
    loadProfile,
    usage: usageStore(),
    claude: claudeApi(),
    model: model('text'),
    track: serverTrack,
    nowMs: () => Date.now(),
  }),
);

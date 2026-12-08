// Edge Function entry: POST { tz, place } or { tz, image_base64 }.

import { handleEatingOut } from './handler.ts';
import { authenticate, claudeApi, loadEating, model, serverTrack, usageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleEatingOut(req, {
    authenticate,
    loadEating,
    usage: usageStore(),
    claude: claudeApi(),
    textModel: model('text'),
    visionModel: model('vision'),
    track: serverTrack,
    nowMs: () => Date.now(),
  }),
);

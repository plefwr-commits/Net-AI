// Edge Function entry: POST { tz, image_base64 }.

import { handleScanPhoto } from './handler.ts';
import { authenticate, claudeApi, model, serverTrack, usageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleScanPhoto(req, {
    authenticate,
    usage: usageStore(),
    claude: claudeApi(),
    model: model('vision'),
    track: serverTrack,
    nowMs: () => Date.now(),
  }),
);

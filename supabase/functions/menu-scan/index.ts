// Edge Function entry: POST { tz, lang, pages: [image_base64, ...], tags }.

import { handleMenuScan } from './handler.ts';
import { authenticate, claudeApi, model, serverTrack, usageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleMenuScan(req, {
    authenticate,
    usage: usageStore(),
    claude: claudeApi(),
    model: model('vision'),
    track: serverTrack,
    nowMs: () => Date.now(),
  }),
);

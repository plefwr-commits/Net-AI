// Edge Function entry: POST { name }. Answers { status: 'ok', url } with the
// dish's picture (drawing it the first time), or 'unavailable' / 'limit'.

import { handleFoodImage } from './handler.ts';
import { authenticate, claimFoodImage, foodImageGenerator, foodImageStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleFoodImage(req, {
    authenticate,
    store: foodImageStore(),
    claim: claimFoodImage,
    generate: foodImageGenerator(),
    nowMs: () => Date.now(),
  }),
);

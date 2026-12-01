// Edge Function entry: POST { swap_id, option }.

import { handleSwapRecipe } from './handler.ts';
import { authenticate, claudeApi, loadEating, model, recipeStore } from '../_shared/server.ts';

Deno.serve((req) =>
  handleSwapRecipe(req, {
    authenticate,
    store: recipeStore(),
    claude: claudeApi(),
    model: model('text'),
    loadEating,
  }),
);

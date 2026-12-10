// Edge Function entry: POST from RevenueCat's webhook (Stage 50). Deployed
// without Supabase's sign-in check (scripts/ship/deploy-functions.sh); the
// Authorization header must match the REVENUECAT_WEBHOOK_SECRET secret.

import { handlePlusWebhook } from './handler.ts';
import { plusWebhookDeps } from '../_shared/server.ts';

Deno.serve((req) => handlePlusWebhook(req, plusWebhookDeps()));

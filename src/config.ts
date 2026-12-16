// Public configuration, bundled into the app from EXPO_PUBLIC_* variables
// (see .env.example). Secrets never live here: the Claude key and model names
// are Supabase secrets, read only by Edge Functions.

export const config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  /**
   * The public privacy policy and terms (Stage 42): pages on the web link built
   * from the same copy as the in-app screens. These are the URLs for the stores.
   */
  privacyPolicyUrl: process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL || 'https://plefwr-commits.github.io/Net-AI/privacy/',
  termsUrl: process.env.EXPO_PUBLIC_TERMS_URL || 'https://plefwr-commits.github.io/Net-AI/terms/',
  /**
   * Stage 57: where an invite link points, with the code added on the end. The
   * web link opens the app at /invite/<code>; once the app is in the stores,
   * point this at a page with the store buttons.
   */
  inviteUrl: process.env.EXPO_PUBLIC_INVITE_URL || 'https://plefwr-commits.github.io/Net-AI/invite/',
  /** Where people write about their data. Empty hides the line until it is set. */
  contactEmail: process.env.EXPO_PUBLIC_CONTACT_EMAIL ?? '',
  /**
   * Open Food Facts asks apps to identify themselves with a name, version and
   * contact. Set EXPO_PUBLIC_OFF_USER_AGENT to e.g. "NetAI/1.0 (you@example.com)".
   */
  openFoodFactsUserAgent: process.env.EXPO_PUBLIC_OFF_USER_AGENT ?? 'NetAI/1.0',
} as const;

export function isBackendConfigured(): boolean {
  return config.supabaseUrl.length > 0 && config.supabaseAnonKey.length > 0;
}

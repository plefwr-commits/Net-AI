// Public configuration, bundled into the app from EXPO_PUBLIC_* variables
// (see .env.example). Secrets never live here: the Claude key and model names
// are Supabase secrets, read only by Edge Functions.

export const config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  /** The one place the privacy policy URL is set. */
  privacyPolicyUrl: process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL ?? 'https://example.com/privacy',
  /**
   * Open Food Facts asks apps to identify themselves with a name, version and
   * contact. Set EXPO_PUBLIC_OFF_USER_AGENT to e.g. "NetAI/1.0 (you@example.com)".
   */
  openFoodFactsUserAgent: process.env.EXPO_PUBLIC_OFF_USER_AGENT ?? 'NetAI/1.0',
} as const;

export function isBackendConfigured(): boolean {
  return config.supabaseUrl.length > 0 && config.supabaseAnonKey.length > 0;
}

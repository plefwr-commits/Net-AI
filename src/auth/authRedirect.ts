// Reads what Supabase put on a sign-in redirect (a Google return or an email
// link): a one-time code, tokens, a token hash, or an error. Values can be in
// the query or after the #.

export interface AuthRedirect {
  code: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  tokenHash: string | null;
  type: string | null;
  error: string | null;
  errorCode: string | null;
}

export function parseAuthRedirect(url: string): AuthRedirect {
  const params = new Map<string, string>();
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';
  for (const part of [query, hash]) {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      const key = decodeURIComponent(eq < 0 ? pair : pair.slice(0, eq));
      const value = eq < 0 ? '' : decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, ' '));
      if (!params.has(key)) params.set(key, value);
    }
  }
  const get = (key: string) => params.get(key) || null;
  return {
    code: get('code'),
    accessToken: get('access_token'),
    refreshToken: get('refresh_token'),
    tokenHash: get('token_hash'),
    type: get('type'),
    error: get('error'),
    errorCode: get('error_code'),
  };
}

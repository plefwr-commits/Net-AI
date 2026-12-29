import { forgetSignInWaysForTests, signInWays } from '@/auth/providers.ts';

const answer = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;
let asked: jest.SpyInstance;

beforeEach(() => {
  forgetSignInWaysForTests();
  asked = jest.spyOn(globalThis, 'fetch');
});
afterEach(() => asked.mockRestore());

describe('signInWays', () => {
  it('shows what the server has on, and asks once', async () => {
    asked.mockResolvedValue(answer({ external: { google: true, apple: false, email: true } }));
    expect(await signInWays()).toEqual({ apple: false, google: true });
    expect(await signInWays()).toEqual({ apple: false, google: true });
    expect(asked).toHaveBeenCalledTimes(1);
    expect(String(asked.mock.calls[0][0])).toMatch(/\/auth\/v1\/settings$/);
  });

  it('shows neither when the server cannot say, and asks again next time', async () => {
    asked.mockRejectedValueOnce(new Error('offline'));
    expect(await signInWays()).toEqual({ apple: false, google: false });
    asked.mockResolvedValueOnce(answer({}, false));
    expect(await signInWays()).toEqual({ apple: false, google: false });
    asked.mockResolvedValueOnce(answer({ external: { apple: true, google: true } }));
    expect(await signInWays()).toEqual({ apple: true, google: true });
  });
});

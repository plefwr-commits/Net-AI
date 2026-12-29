import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { authFlowStore, resetAuthFlow } from '@/auth/authFlow.ts';
import { signInWays } from '@/auth/providers.ts';
import { sessionStore } from '@/auth/session.ts';
import { continueWithEmail, continueWithGoogle } from '@/auth/signIn.ts';
import { WelcomeScreen } from '@/screens/setup/WelcomeScreen.tsx';
import { SignInScreen } from '@/screens/signin/SignInScreen.tsx';

import { allText, countPrimaryButtons, isDisabled } from './helpers.ts';

jest.mock('@/auth/signInDeps.ts', () => ({
  signInDeps: () => ({}),
  appleSignInAvailable: jest.fn(async () => false),
}));
jest.mock('@/auth/providers.ts', () => ({ signInWays: jest.fn(async () => ({ apple: true, google: true })) }));
jest.mock('@/auth/signIn.ts', () => ({
  ...jest.requireActual('@/auth/signIn.ts'),
  continueWithApple: jest.fn(),
  continueWithGoogle: jest.fn(),
  continueWithEmail: jest.fn(),
}));
jest.mock('expo-apple-authentication', () => ({
  AppleAuthenticationButton: () => null,
  AppleAuthenticationButtonType: { SIGN_IN: 0, SIGN_UP: 2 },
  AppleAuthenticationButtonStyle: { WHITE: 0 },
}));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  resetAuthFlow();
  sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
});

describe('Sign in', () => {
  it('offers a guest sign-up with Google and an email link, one amber button and no banned words', async () => {
    await render(<SignInScreen />);
    await flush();
    expect(text()).toContain('Sign up free');
    expect(text()).toContain('Keep your meals and streak, and get 40 AI actions a day.');
    expect(screen.getByTestId('google')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(isDisabled(screen.getByTestId('send-link'))).toBe(true);
    expect(text()).not.toMatch(BANNED);
  });

  it('sends an email link and says where it went', async () => {
    (continueWithEmail as jest.Mock).mockResolvedValue({ status: 'email_sent', email: 'sam@example.com' });
    await render(<SignInScreen />);
    await flush();
    await fireEvent.changeText(screen.getByTestId('email-input'), 'sam@example.com');
    expect(isDisabled(screen.getByTestId('send-link'))).toBe(false);
    await fireEvent.press(screen.getByTestId('send-link'));
    await flush();
    expect(continueWithEmail).toHaveBeenCalledWith({}, 'sam@example.com');
    expect(screen.getByTestId('check-email').props.children).toBe('Tap the link we sent to sam@example.com. Open it on this phone.');
    await fireEvent.press(screen.getByTestId('different-email'));
    expect(screen.getByTestId('email-input')).toBeTruthy();
  });

  it('goes back where the guest came from once they are signed up in place', async () => {
    (continueWithGoogle as jest.Mock).mockResolvedValue({ status: 'done', path: 'converted' });
    await render(<SignInScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('google'));
    await flush();
    expect(router.back).toHaveBeenCalled();
    expect(authFlowStore.get()).toEqual({ status: 'idle' });
  });

  it("opens the account's Home after moving to an existing account", async () => {
    (continueWithGoogle as jest.Mock).mockResolvedValue({ status: 'done', path: 'claimed' });
    await render(<SignInScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('google'));
    await flush();
    expect(router.replace).toHaveBeenCalledWith('/home');
  });

  it('shows a failure and ignores a second tap while one sign-in runs', async () => {
    let finish: (v: unknown) => void = () => {};
    (continueWithGoogle as jest.Mock).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await render(<SignInScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('google'));
    expect(text()).toContain('Signing you in');
    expect(isDisabled(screen.getByTestId('google'))).toBe(true);
    await act(async () => finish({ status: 'failed' }));
    expect(continueWithGoogle).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('sign-in-failed')).toBeTruthy();
  });

  it('welcomes back a returning user, and points someone with no account to Setup', async () => {
    sessionStore.set({ status: 'none', userId: null, isGuest: false });
    (continueWithGoogle as jest.Mock).mockResolvedValue({ status: 'no_account' });
    await render(<SignInScreen />);
    await flush();
    expect(text()).toContain('Welcome back');
    await fireEvent.press(screen.getByTestId('google'));
    await flush();
    expect(screen.getByTestId('no-account').props.children).toBe(
      'No Net AI account uses that sign-in. Set up first, then sign up from Settings.',
    );
    await fireEvent.press(screen.getByTestId('set-up'));
    expect(router.replace).toHaveBeenCalledWith('/setup/goal');
  });
});

// A button for a sign-in the server has off only opens an error page.
describe('Sign in, before Google and Apple are switched on', () => {
  beforeEach(() => (signInWays as jest.Mock).mockResolvedValue({ apple: false, google: false }));
  afterEach(() => (signInWays as jest.Mock).mockResolvedValue({ apple: true, google: true }));

  it('offers only the email box, and does not call it the other way', async () => {
    await render(<SignInScreen />);
    await flush();
    expect(screen.queryByTestId('google')).toBeNull();
    expect(text()).not.toContain('Or use your email');
    expect(text()).toContain('Email');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  const send = async () => {
    (continueWithEmail as jest.Mock).mockResolvedValue({ status: 'failed' });
    await render(<SignInScreen />);
    await flush();
    await fireEvent.changeText(screen.getByTestId('email-input'), 'sam@example.com');
    await fireEvent.press(screen.getByTestId('send-link'));
    await flush();
    return screen.getByTestId('sign-in-failed').props.children;
  };

  it('says a guest lost nothing when the link does not send', async () => {
    expect(await send()).toBe("That link didn't send. Nothing you logged is lost, so carry on and try again later.");
  });

  it('asks someone coming back to check the address', async () => {
    sessionStore.set({ status: 'none', userId: null, isGuest: false });
    expect(await send()).toBe("That link didn't send. Check the address, and try again in a bit.");
  });
});

describe('Welcome', () => {
  it('lets someone with no session sign in instead, and hides that once a user exists', async () => {
    sessionStore.set({ status: 'none', userId: null, isGuest: false });
    await render(<WelcomeScreen />);
    await fireEvent.press(screen.getByTestId('have-account'));
    expect(router.push).toHaveBeenCalledWith('/sign-in');
    await act(async () => sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true }));
    expect(screen.queryByTestId('have-account')).toBeNull();
  });
});

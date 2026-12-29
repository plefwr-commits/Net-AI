// Sign up (a guest keeps everything) or sign in (from Setup's "I already have
// an account"): Apple, Google, or a link sent by email. Apple and Google only
// show once the server has them switched on (providers.ts).

import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { authFlowStore, resetAuthFlow, runAuth } from '@/auth/authFlow.ts';
import { signInWays } from '@/auth/providers.ts';
import { useSession } from '@/auth/session.ts';
import { continueWithApple, continueWithEmail, continueWithGoogle, isEmail, type SignInMethod, type SignInOutcome } from '@/auth/signIn.ts';
import { appleSignInAvailable, signInDeps } from '@/auth/signInDeps.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { TextField } from '@/components/TextField.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { startFresh } from '@/lib/navigation.ts';
import { useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';
import { LegalAgree } from '@/screens/legal/LegalAgree.tsx';

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function SignInScreen() {
  const session = useSession();
  const flow = useStore(authFlowStore);
  const [email, setEmail] = useState('');
  const [ways, setWays] = useState({ apple: false, google: false });
  // What was tapped last, so a miss says what missed.
  const [tried, setTried] = useState<SignInMethod | null>(null);
  // A guest signs up; with no session it's a returning sign-in. Fixed when the
  // screen opens, so the title doesn't change the moment a guest's sign-up lands.
  const [signingUp] = useState(session.isGuest);
  const working = flow.status === 'working';

  useEffect(() => {
    let active = true;
    void Promise.all([appleSignInAvailable(), signInWays()]).then(([phone, server]) => {
      if (active) setWays({ apple: phone && server.apple, google: server.google });
    });
    return () => {
      active = false;
      // An unfinished message shouldn't greet the next visit.
      const status = authFlowStore.get().status;
      if (status === 'failed' || status === 'no_account' || status === 'done') resetAuthFlow();
    };
  }, []);

  useEffect(() => {
    if (flow.status !== 'done') return;
    const path = flow.path;
    resetAuthFlow();
    // Signed up in place: back to where they were. Another account: start from its Home.
    if (path === 'converted') leave();
    else startFresh('/home');
  }, [flow]);

  if (flow.status === 'email_sent') {
    return (
      <Screen back={leave}>
        <ScreenHeader title={copy.signIn.checkEmailTitle} />
        <AppText tone="secondary" testID="check-email">
          {copy.signIn.checkEmailBody(flow.email)}
        </AppText>
        <TextLink inline testID="different-email" label={copy.signIn.differentEmail} onPress={resetAuthFlow} />
      </Screen>
    );
  }

  const deps = () => signInDeps();
  const start = (method: SignInMethod, task: () => Promise<SignInOutcome>) => {
    setTried(method);
    void runAuth(method, task);
  };
  const emailOk = isEmail(email);

  return (
    <Screen
      // Not in the middle of signing in.
      back={() => {
        if (!working) leave();
      }}
      footer={
        <PrimaryButton
          testID="send-link"
          label={copy.signIn.sendLink}
          busy={working && flow.method === 'email'}
          busyLabel={copy.signIn.sending}
          disabled={!emailOk || working}
          onPress={() => start('email', () => continueWithEmail(deps(), email))}
        />
      }
    >
      <ScreenHeader title={signingUp ? copy.signIn.signUpTitle : copy.signIn.returningTitle} line={signingUp ? copy.signIn.signUpSubtitle : copy.signIn.returningSubtitle} />

      {ways.apple || ways.google ? (
        <View style={styles.group}>
          {ways.apple ? (
            <AppleAuthentication.AppleAuthenticationButton
              testID="apple"
              buttonType={signingUp ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={radius.pill}
              style={styles.apple}
              onPress={() => start('apple', () => continueWithApple(deps()))}
            />
          ) : null}
          {ways.google ? (
            <SecondaryButton testID="google" label={copy.signIn.google} leading={<Icon name="logo-google" tint={color.text} small />} disabled={working} onPress={() => start('google', () => continueWithGoogle(deps()))} />
          ) : null}
        </View>
      ) : null}

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {ways.apple || ways.google ? copy.signIn.orEmail : copy.signIn.emailLabel}
        </AppText>
        <TextField
          testID="email-input"
          value={email}
          onChangeText={setEmail}
          placeholder={copy.signIn.emailPlaceholder}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={() => {
            if (emailOk && !working) start('email', () => continueWithEmail(deps(), email));
          }}
          accessibilityLabel={copy.signIn.emailLabel}
        />
      </View>

      {working && flow.method !== 'email' ? <AppText tone="secondary">{copy.signIn.working}</AppText> : null}
      {flow.status === 'failed' ? (
        <AppText tone="secondary" testID="sign-in-failed">
          {tried !== 'email' ? copy.signIn.failed : signingUp ? copy.signIn.emailFailedGuest : copy.signIn.emailFailed}
        </AppText>
      ) : null}
      {flow.status === 'no_account' ? (
        <View style={styles.group}>
          <AppText tone="secondary" testID="no-account">
            {copy.signIn.noAccount}
          </AppText>
          {signingUp ? null : (
            <TextLink
              inline
              testID="set-up"
              label={copy.signIn.setUp}
              onPress={() => {
                resetAuthFlow();
                startFresh('/setup/goal');
              }}
            />
          )}
        </View>
      ) : null}
      <LegalAgree />
    </Screen>
  );
}

const styles = sheet(() => ({
  group: { gap: spacing.sm },
  apple: { height: size.buttonHeight },
}));

// Sign up (a guest keeps everything) or sign in (from Setup's "I already have
// an account"): Apple, Google, or a link sent by email.

import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { authFlowStore, resetAuthFlow, runAuth } from '@/auth/authFlow.ts';
import { useSession } from '@/auth/session.ts';
import { continueWithApple, continueWithEmail, continueWithGoogle, isEmail } from '@/auth/signIn.ts';
import { appleSignInAvailable, signInDeps } from '@/auth/signInDeps.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { startFresh } from '@/lib/navigation.ts';
import { useStore } from '@/state/store.ts';
import { color, fontSize, radius, size, spacing } from '@/theme/tokens.ts';
import { LegalAgree } from '@/screens/legal/LegalAgree.tsx';

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function SignInScreen() {
  const session = useSession();
  const flow = useStore(authFlowStore);
  const [email, setEmail] = useState('');
  const [apple, setApple] = useState(false);
  // A guest signs up; with no session it's a returning sign-in. Fixed when the
  // screen opens, so the title doesn't change the moment a guest's sign-up lands.
  const [signingUp] = useState(session.isGuest);
  const working = flow.status === 'working';

  useEffect(() => {
    let active = true;
    void appleSignInAvailable().then((ok) => {
      if (active) setApple(ok);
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
      <Screen footer={<TextLink label={copy.signIn.back} onPress={leave} />}>
        <AppText variant="headline" weight="bold" accessibilityRole="header">
          {copy.signIn.checkEmailTitle}
        </AppText>
        <AppText tone="secondary" testID="check-email">
          {copy.signIn.checkEmailBody(flow.email)}
        </AppText>
        <TextLink inline testID="different-email" label={copy.signIn.differentEmail} onPress={resetAuthFlow} />
      </Screen>
    );
  }

  const deps = () => signInDeps();
  const emailOk = isEmail(email);

  return (
    <Screen
      footer={
        <>
          <PrimaryButton
            testID="send-link"
            label={copy.signIn.sendLink}
            busy={working && flow.method === 'email'}
            busyLabel={copy.signIn.sending}
            disabled={!emailOk || working}
            onPress={() => void runAuth('email', () => continueWithEmail(deps(), email))}
          />
          <TextLink label={copy.signIn.back} disabled={working} onPress={leave} />
        </>
      }
    >
      <View style={styles.header}>
        <AppText variant="headline" weight="bold" accessibilityRole="header">
          {signingUp ? copy.signIn.signUpTitle : copy.signIn.returningTitle}
        </AppText>
        <AppText tone="secondary">{signingUp ? copy.signIn.signUpSubtitle : copy.signIn.returningSubtitle}</AppText>
      </View>

      <View style={styles.group}>
        {apple ? (
          <AppleAuthentication.AppleAuthenticationButton
            testID="apple"
            buttonType={signingUp ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={radius.pill}
            style={styles.apple}
            onPress={() => void runAuth('apple', () => continueWithApple(deps()))}
          />
        ) : null}
        <SecondaryButton testID="google" label={copy.signIn.google} disabled={working} onPress={() => void runAuth('google', () => continueWithGoogle(deps()))} />
      </View>

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.signIn.orEmail}
        </AppText>
        <TextInput
          testID="email-input"
          value={email}
          onChangeText={setEmail}
          placeholder={copy.signIn.emailPlaceholder}
          placeholderTextColor={color.textMuted}
          selectionColor={color.accent}
          cursorColor={color.accent}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={() => {
            if (emailOk && !working) void runAuth('email', () => continueWithEmail(deps(), email));
          }}
          accessibilityLabel={copy.signIn.emailLabel}
          style={styles.input}
        />
      </View>

      {working && flow.method !== 'email' ? <AppText tone="secondary">{copy.signIn.working}</AppText> : null}
      {flow.status === 'failed' ? (
        <AppText tone="secondary" testID="sign-in-failed">
          {copy.signIn.failed}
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

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  group: { gap: spacing.sm },
  apple: { height: size.buttonHeight },
  input: {
    minHeight: size.inputHeight,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.bodyLarge,
    paddingHorizontal: spacing.md,
  },
});

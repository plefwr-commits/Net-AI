// Where an email sign-in link (and, on Android, a Google return) opens the app.

import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { authFlowStore, resetAuthFlow, runAuth } from '@/auth/authFlow.ts';
import { completeAuthLink } from '@/auth/signIn.ts';
import { signInDeps } from '@/auth/signInDeps.ts';
import { startBoot } from '@/boot/boot.ts';
import { AppText } from '@/components/AppText.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { startFresh } from '@/lib/navigation.ts';
import { useStore } from '@/state/store.ts';

export default function AuthCallback() {
  const url = Linking.useLinkingURL();
  const flow = useStore(authFlowStore);
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!url || handled.current === url) return;
    handled.current = url;
    // A sign-in already running in the app (Google on Android) finishes this return itself.
    if (authFlowStore.get().status === 'working') return;
    void startBoot().then(() => runAuth('email', () => completeAuthLink(signInDeps(), url)));
  }, [url]);

  useEffect(() => {
    if (flow.status === 'done') {
      resetAuthFlow();
      startFresh('/home');
    } else if (flow.status === 'failed' || flow.status === 'no_account') {
      router.replace('/sign-in');
    }
  }, [flow]);

  return (
    <Screen center>
      <AppText tone="secondary" align="center">
        {copy.signIn.working}
      </AppText>
    </Screen>
  );
}

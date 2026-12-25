// Stage 45: Find support. Opened from the safety net's card, Settings and
// Coach. Warm words, then real places to turn: a doctor or dietitian, a text
// (Crisis Text Line, or 988 with AYUDA in Spanish) and a call to 988 in the US,
// and findahelpline.com elsewhere. A way to turn numbers off is here too.
// Nothing here is advice, and the app says so.

import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Linking, Platform, View } from 'react-native';

import { track } from '@/analytics/index.ts';
import { setNumbersOff, useCalm } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { PlateView } from '@/components/Material.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, radius, size, spacing } from '@/theme/tokens.ts';

const FROM = ['care', 'settings', 'coach'] as const;
type From = (typeof FROM)[number];

/** A text with its first word already typed (iOS and Android write the body differently). */
export const textLink = (number: string, word: string) => (Platform.OS === 'ios' ? `sms:${number}&body=${word}` : `sms:${number}?body=${word}`);
export const CALL_LINK = 'tel:988';
export const ABROAD_LINK = 'https://findahelpline.com';

function Place({ testID, icon, tint, title, body, action, onPress, index }: { testID: string; icon: IconName; tint: string; title: string; body: string; action?: string; onPress?: () => void; index: number }) {
  return (
    <FadeIn delayMs={index * duration.legalStagger}>
      <Card testID={testID}>
        <View style={styles.head}>
          <View style={[styles.icon, { borderColor: tint }]}>
            <Icon name={icon} tint={tint} />
          </View>
          <AppText variant="bodyLarge" weight="semibold" style={styles.flex}>
            {title}
          </AppText>
        </View>
        <AppText>{body}</AppText>
        {action && onPress ? <TextLink inline testID={`${testID}-action`} label={action} onPress={onPress} /> : null}
      </Card>
    </FadeIn>
  );
}

export function SupportScreen() {
  const params = useLocalSearchParams<{ from?: string }>();
  const from: From = (FROM as readonly string[]).includes(params.from ?? '') ? (params.from as From) : 'settings';
  const calm = useCalm();
  useEffect(() => {
    track('support_opened', { from });
    // Once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const contact = (kind: 'text' | 'call' | 'abroad', open: () => Promise<unknown>) => () => {
    playHaptic('select');
    track('support_contact', { kind });
    void open().catch(() => {});
  };

  return (
    <Screen back={() => (router.canGoBack() ? router.back() : router.replace('/'))} leaveID="support-back" pageName={copy.calm.supportTitle}>
      <PlateView colors={gradient.lab} style={styles.hero}>
        <Icon name="heart" tint={color.onPrimary} big />
        <AppText variant="headline" weight="bold" tone="onPrimary" accessibilityRole="header" testID="support-title">
          {copy.calm.supportTitle}
        </AppText>
        <AppText tone="onPrimary">{copy.calm.supportIntro}</AppText>
      </PlateView>

      <Place index={0} testID="support-doctor" icon="medkit" tint={color.feelMood} title={copy.calm.supportDoctorTitle} body={copy.calm.supportDoctorBody} />
      <Place
        index={1}
        testID="support-text"
        icon="chatbubbles"
        tint={color.feelGut}
        title={copy.calm.supportTextTitle}
        body={copy.calm.supportTextBody}
        action={copy.calm.supportTextAction}
        onPress={contact('text', () => Linking.openURL(textLink(copy.calm.supportTextNumber, copy.calm.supportTextWord)))}
      />
      <Place
        index={2}
        testID="support-call"
        icon="call"
        tint={color.feelEnergy}
        title={copy.calm.supportCallTitle}
        body={copy.calm.supportCallBody}
        action={copy.calm.supportCallAction}
        onPress={contact('call', () => Linking.openURL(CALL_LINK))}
      />
      <Place
        index={3}
        testID="support-abroad"
        icon="globe"
        tint={color.feelMood}
        title={copy.calm.supportAbroadTitle}
        body={copy.calm.supportAbroadBody}
        action={copy.calm.supportAbroadAction}
        onPress={contact('abroad', () => WebBrowser.openBrowserAsync(ABROAD_LINK))}
      />
      <Place
        index={4}
        testID="support-numbers"
        icon="leaf"
        tint={color.feelGut}
        title={copy.calm.supportNumbersTitle}
        body={calm.numbersOff ? copy.calm.numbersOffOn : copy.calm.supportNumbersBody}
        action={calm.numbersOff ? undefined : copy.calm.turnOff}
        onPress={
          calm.numbersOff
            ? undefined
            : () => {
                playHaptic('select');
                void setNumbersOff(true, 'support');
              }
        }
      />
      <AppText variant="small" tone="secondary" testID="support-note">
        {copy.calm.supportNote}
      </AppText>
    </Screen>
  );
}

const styles = sheet(() => ({
  hero: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  icon: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.pill, borderWidth: size.borderWidth, alignItems: 'center', justifyContent: 'center' },
}));

// Women part 6 on Today: asked once, of someone who has never said what they'd
// like extra help with (they skipped setup's question, or set up before there was
// one). A tap adds it and opens its page. "Not now" puts it away for good; the
// Health tab and Settings keep the way in.

import { Pressable, View } from 'react-native';

import type { HelpTopic } from '@core/feelGood.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { copy } from '@/copy/en-US.ts';
import { putHelpAway, setHelpTopics } from '@/feelGood/feelGood.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, size, spacing } from '@/theme/tokens.ts';

import { openTopic } from './openTopic.ts';
import { TOPIC_ICON } from './parts.tsx';

export function HelpAskCard({ options }: { options: readonly HelpTopic[] }) {
  return (
    <Card testID="help-ask-card">
      <View style={styles.words}>
        <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header">
          {copy.feelGood.helpAsk}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.feelGood.helpAskLine}
        </AppText>
      </View>
      <View>
        {options.map((topic, i) => (
          <Pressable
            key={topic}
            testID={`help-ask-${topic}`}
            accessibilityRole="button"
            accessibilityLabel={`${copy.feelGood.topics[topic].label}. ${copy.feelGood.topics[topic].detail}`}
            onPress={() => {
              playHaptic('select');
              void setHelpTopics([topic]);
              openTopic(topic);
            }}
            style={({ pressed }) => [styles.row, i > 0 ? styles.ruled : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <IconTile name={TOPIC_ICON[topic]} />
            <AppText weight="semibold" style={styles.flex}>
              {copy.feelGood.topics[topic].label}
            </AppText>
            <Icon name="chevron-forward" tint={color.textMuted} small />
          </Pressable>
        ))}
      </View>
      <TextLink
        inline
        tone="muted"
        testID="help-ask-later"
        label={copy.feelGood.helpAskLater}
        onPress={() => {
          playHaptic('select');
          void putHelpAway();
        }}
      />
    </Card>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  words: { gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin, paddingVertical: spacing.sm },
  ruled: { borderTopWidth: size.hairline, borderTopColor: color.border },
}));

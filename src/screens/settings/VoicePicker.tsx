// Women part 4: how the app talks, warm or sporty, each shown as a line it
// would say about the same day. It changes at once, on this phone.

import { View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { pickVoice, useVoice } from '@/copy/voice.ts';
import { VOICES } from '@/copy/voiceState.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { ChoicePair } from './ChoicePair.tsx';

export function VoicePicker() {
  const { voice } = useVoice();
  return (
    <ChoicePair
      testID="app-voice"
      label={copy.settings.voiceLabel}
      values={VOICES}
      names={copy.settings.voices}
      hints={copy.settings.voiceHints}
      chosen={voice}
      onPick={(next) => void pickVoice(next)}
      sample={(value) => (
        <View style={styles.bubble}>
          <AppText variant="small" align="center">
            {copy.settings.voiceSamples[value]}
          </AppText>
        </View>
      )}
    />
  );
}

const styles = sheet(() => ({
  bubble: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.background,
  },
}));

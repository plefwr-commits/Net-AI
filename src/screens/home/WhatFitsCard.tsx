// The result of "What fits next?": one suggestion, protein first, calories
// second, logged in one tap.

import { router } from 'expo-router';
import { View } from 'react-native';

import type { WhatFitsResult } from '@core/aiSchemas.ts';
import { limitMessageKey, type AiLimitScope } from '@core/aiLimits.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { DishPhoto } from '@/components/DishPhoto.tsx';
import { Icon } from '@/components/Icon.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { startChef } from '@/cook/chefSession.ts';
import { copy } from '@/copy/en-US.ts';
import type { House } from '@/ideas/house.ts';
import { CookItButton } from '@/screens/cook/CookItButton.tsx';
import { HouseNote } from '@/screens/ideas/HouseNote.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, spacing } from '@/theme/tokens.ts';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';

export type WhatFitsState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  /** `house` when it's one of the app's own recipes, not Claude's. */
  | { kind: 'result'; suggestion: WhatFitsResult; atMax: boolean; house?: House | null }
  | { kind: 'fallback' }
  | { kind: 'limit'; scope: AiLimitScope };

export interface WhatFitsCardProps {
  state: WhatFitsState;
  onLog: (suggestion: WhatFitsResult) => void;
  onRetry: () => void;
  onClose: () => void;
  /** Off in "Protein only" (Stage 29). */
  showCalories?: boolean;
}

export function WhatFitsCard({ state, onLog, onRetry, onClose, showCalories = true }: WhatFitsCardProps) {
  if (state.kind === 'idle') return null;
  return (
    <Card testID="what-fits-card" raised>
      {state.kind === 'loading' ? (
        <AppText tone="secondary" align="center">
          {copy.whatFits.finding}
        </AppText>
      ) : null}
      {state.kind === 'result' ? (
        <>
          <View style={styles.lead}>
            <Icon name={state.house ? 'restaurant-outline' : 'sparkles-outline'} tint={color.accent} small />
            <AppText variant="small" weight="semibold" tone="accent">
              {copy.whatFits.button}
            </AppText>
          </View>
          <AppText variant="headline" weight="bold" tone="protein" testID="what-fits-protein">
            {copy.protein.gainLead(Math.round(state.suggestion.protein_g))}
          </AppText>
          <DishPhoto name={state.suggestion.name} testID="what-fits-picture" />
          <AppText variant="bodyLarge" weight="semibold">
            {state.suggestion.name}
          </AppText>
          <AppText variant="small" tone="secondary">
            {showCalories ? `${state.suggestion.portion}, ${copy.calories.kcal(state.suggestion.calories)}` : state.suggestion.portion}
          </AppText>
          {state.atMax ? (
            <AppText variant="small" testID="what-fits-at-max">
              {copy.whatFits.atMax}
            </AppText>
          ) : null}
          {state.suggestion.ingredients && state.suggestion.steps ? (
            <CookItButton
              testID="what-fits-cook"
              label={copy.chef.howToMake}
              detail={copy.chef.stepsCount(state.suggestion.steps.length)}
              onPress={() => {
                const s = state.suggestion;
                startChef({
                  recipe: { name: s.name, proteinG: s.protein_g, calories: s.calories, ingredients: s.ingredients ?? [], steps: s.steps ?? [] },
                  onMade: () => onLog(s),
                });
              }}
            />
          ) : null}
          {state.house ? <HouseNote house={state.house} from="what-fits" /> : null}
          <View style={styles.actions}>
            <View style={styles.flex}>
              <SecondaryButton testID="what-fits-log" label={copy.whatFits.logIt} onPress={() => onLog(state.suggestion)} />
            </View>
            <TextLink label={copy.whatFits.close} onPress={onClose} />
          </View>
        </>
      ) : null}
      {state.kind === 'fallback' ? (
        <>
          <AppText tone="secondary" align="center">
            {copy.whatFits.noneRightNow}
          </AppText>
          <TextLink testID="what-fits-retry" label={copy.whatFits.tryAgain} onPress={onRetry} />
        </>
      ) : null}
      {state.kind === 'limit' ? (
        <>
          <AppText align="center" testID="what-fits-limit">
            {copy.ai[limitMessageKey(state.scope)]}
          </AppText>
          {state.scope === 'guest_lifetime' ? (
            <TextLink testID="what-fits-sign-up" label={copy.signIn.signUpLink} onPress={() => router.push('/sign-in')} />
          ) : null}
          <PlusLimitLink scope={state.scope} from="what-fits" />
          <TextLink label={copy.whatFits.close} onPress={onClose} />
        </>
      ) : null}
    </Card>
  );
}

const styles = sheet(() => ({
  lead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.sm },
  flex: { flex: 1 },
}));

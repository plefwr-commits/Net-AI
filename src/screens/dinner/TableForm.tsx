// Who's at the table: how many, whether someone small or picky is there, what
// they'll always eat, and what anyone can't have. Asked once.

import { SURE_FOODS, sureFoodsFor, type Table, TABLE_LIMITS } from '@core/dinner.ts';
import { type Avoid, AVOIDS, suitsDiet } from '@core/personal.ts';
import type { RecipePrefs } from '@core/recipes.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { CountStepper } from '@/components/CountStepper.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

import { Chips } from './Chips.tsx';

const t = copy.dinner;

const toggled = <T,>(list: readonly T[], value: T): T[] => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export function TableForm({ table, prefs, onChange }: { table: Table; prefs: RecipePrefs; onChange: (next: Table) => void }) {
  const set = (part: Partial<Table>) => onChange({ ...table, ...part });
  const flip = (part: Partial<Table>) => {
    playHaptic('select');
    set(part);
  };
  const sure = sureFoodsFor([...table.avoid, ...prefs.avoid]);
  // What she leaves out herself counts already, so it isn't asked again.
  const others = AVOIDS.filter((a) => !prefs.avoid.includes(a));
  const askMeat = !suitsDiet(prefs.diet, 'pescatarian');
  const avoids: { value: Avoid | 'meat'; label: string }[] = [...others.map((a) => ({ value: a, label: copy.personal.avoids[a] })), ...(askMeat ? [{ value: 'meat' as const, label: t.meat }] : [])];
  return (
    <>
      <Section title={t.tableTitle} line={t.tableLine}>
        <Card testID="dinner-table-form" style={styles.card}>
          <CountStepper testID="dinner-grownups" title={t.grownups} value={table.grownups} valueText={String(table.grownups)} {...TABLE_LIMITS.grownups} fewer={t.fewer} more={t.more} onChange={(grownups) => set({ grownups })} />
          <CountStepper testID="dinner-kids" title={t.kids} value={table.kids} valueText={String(table.kids)} {...TABLE_LIMITS.kids} fewer={t.fewer} more={t.more} onChange={(kids) => set({ kids })} />
          {table.kids > 0 ? (
            <FadeIn style={styles.card}>
              <Toggle testID="dinner-small" label={t.small(table.kids)} detail={t.smallLine} value={table.small} onChange={(small) => flip({ small })} />
              <Toggle testID="dinner-picky" label={t.picky(table.kids)} detail={t.pickyLine} value={table.picky} onChange={(picky) => flip({ picky })} />
            </FadeIn>
          ) : null}
        </Card>
      </Section>

      {table.kids > 0 ? (
        <Section title={t.sureTitle(table.kids)} line={t.sureLine}>
          <Chips testID="dinner-sure" label={t.sureTitle(table.kids)} many options={SURE_FOODS.filter((f) => sure.includes(f)).map((f) => ({ value: f, label: t.sure[f] }))} picked={table.sure} onPick={(f) => set({ sure: toggled(table.sure, f) })} />
        </Section>
      ) : null}

      <Section title={t.avoidTitle} line={t.avoidLine}>
        <Chips
          testID="dinner-avoid"
          label={t.avoidTitle}
          many
          options={avoids}
          picked={[...table.avoid, ...(table.noMeat ? (['meat'] as const) : [])]}
          onPick={(a) => (a === 'meat' ? set({ noMeat: !table.noMeat }) : set({ avoid: toggled(table.avoid, a) }))}
        />
        {prefs.avoid.length > 0 ? (
          <AppText variant="small" tone="secondary" testID="dinner-avoid-yours">
            {t.avoidYours(prefs.avoid.map((a) => copy.personal.avoids[a].toLowerCase()).join(copy.personal.listComma))}
          </AppText>
        ) : null}
      </Section>
    </>
  );
}

const styles = sheet(() => ({
  card: { gap: spacing.md },
}));

// Settings: who it's for, the plan with its numbers, the person's own things
// (cookbook, plates, lists), and a row for each page of preferences that says how
// it's set now. Then the account, privacy and terms (Stage 42), and Delete account
// (asks once, then deletes everything). The care report, GLP-1 and cycle-aware
// mode live in Health, so nothing is in two places.

import { toAppDay } from '@core/days.ts';
import { helpTopicsFor } from '@core/feelGood.ts';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { computeTargets } from '@core/nutrition.ts';
import { paceApplies } from '@core/pace.ts';
import type { Goal } from '@core/types.ts';

import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { useMealPhotos } from '@/photos/mealPhotos.ts';
import { plusActiveNow } from '@/plus/plus.ts';
import { InviteRow } from '@/screens/invites/InviteRow.tsx';
import { PlusRow } from '@/screens/plus/PlusRow.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { useCookbook } from '@/cook/cookbook.ts';
import { useShoppingList } from '@/cook/shoppingList.ts';
import { usePlan } from '@/cook/weekPlan.ts';
import { useCycle } from '@/cycle/cycle.ts';
import { chosenTopics, feelGoodOn, useFeelGood } from '@/feelGood/feelGood.ts';
import { useTaste } from '@/learn/taste.ts';
import { copy, formatGrams, formatNumber } from '@/copy/en-US.ts';
import { useLanguage } from '@/copy/language.ts';
import { startFresh } from '@/lib/navigation.ts';
import { appNow } from '@/lib/time.ts';
import { kitchenList } from '@/profile/kitchens.ts';
import { useProfile } from '@/profile/profile.ts';
import { deleteAccount, signOut } from '@/settings/account.ts';
import { formatTarget } from '@/settings/plan.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';

import { useSoundsOn } from '@/lib/sounds.ts';
import { useNumbersOff } from '@/calm/calm.ts';

import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing, wornLook } from '@/theme/tokens.ts';

const GOAL_ICON: Record<Goal, IconName> = { lose: 'trending-down', maintain: 'pause', gain: 'trending-up' };

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function SettingsScreen({ inTab = false }: { inTab?: boolean }) {
  const profile = useProfile();
  const session = useSession();
  const language = useLanguage();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const soundsOn = useSoundsOn();
  const numbersOff = useNumbersOff();
  const timeZone = useTimeZone();
  const nowMs = useNow(60_000);
  const cookbook = useCookbook();
  const { photos } = useMealPhotos();
  const shoppingToGet = useShoppingList().filter((i) => !i.checked).length;
  const learned = useTaste();
  const feelGood = useFeelGood();
  const cycle = useCycle();
  const todayDate = toAppDay(nowMs, timeZone).date;
  const planned = usePlan(todayDate).filter((d) => !d.cooked && d.date >= todayDate).length;

  if (!profile) return <Redirect href="/" />;
  const targets = computeTargets(profile, appNow().date);
  const isGuest = session.isGuest;
  const helpOptions = helpTopicsFor(profile);
  const helpCount = chosenTopics(feelGood.topics, helpOptions, cycle.on).length;
  const feelGoodLine = !feelGoodOn(feelGood.on, profile.sex)
    ? copy.feelGood.settingsRowOff
    : helpCount > 0
      ? copy.feelGood.settingsRowTopics(helpCount)
      : helpOptions.includes('cycle')
        ? copy.feelGood.settingsRowChoose
        : copy.feelGood.settingsRowOn;

  async function onDelete() {
    setDeleting(true);
    setDeleteFailed(false);
    const result = await deleteAccount();
    setDeleting(false);
    if (result === 'deleted') startFresh('/welcome');
    else setDeleteFailed(true);
  }

  async function onSignOut() {
    setSigningOut(true);
    await signOut();
    startFresh('/welcome');
  }

  if (confirmDelete) {
    return (
      <Screen
        center
        tab={inTab}
        footer={
          <>
            {deleteFailed ? (
              <AppText variant="small" tone="secondary" align="center" testID="delete-failed">
                {copy.settings.deleteFailed}
              </AppText>
            ) : null}
            <SecondaryButton
              testID="delete-confirm"
              label={deleting ? copy.settings.deleting : copy.settings.deleteConfirm}
              disabled={deleting}
              onPress={() => void onDelete()}
            />
            <TextLink testID="delete-cancel" label={copy.settings.cancel} disabled={deleting} onPress={() => setConfirmDelete(false)} />
          </>
        }
      >
        <ScreenHeader title={copy.settings.deleteTitle} line={copy.settings.deleteBody} />
        {plusActiveNow() ? (
          <AppText weight="semibold" testID="delete-plus-note">
            {copy.plus.deleteNote}
          </AppText>
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen
      tab={inTab}
      back={inTab ? undefined : goBack}
      footer={
        isGuest ? <PrimaryButton testID="sign-up" label={copy.settings.signUp} onPress={() => router.push('/sign-in')} /> : undefined
      }
    >
      <ScreenHeader title={copy.settings.title} />

      <Card testID="personal-summary">
        <AppText variant="title" weight="bold" tone={profile.displayName ? 'default' : 'muted'}>
          {profile.displayName ?? copy.personal.summaryNoName}
        </AppText>
        <AppText tone="secondary">
          {copy.personal.summary(
            profile.focus ? copy.personal.focus[profile.focus].label : null,
            copy.personal.diets[profile.diet],
            profile.avoid.length === 0
              ? null
              : profile.avoid.length <= 2
                ? copy.personal.noFoods(profile.avoid.map((a) => copy.personal.avoids[a].toLowerCase()).join(copy.personal.orJoin))
                : copy.personal.skipsFoods(profile.avoid.length),
          )}
        </AppText>
        {profile.kitchens.length > 0 ? (
          <View style={styles.kitchensLine} testID="personal-kitchens">
            <Icon name="earth" tint={color.accent} small />
            <AppText variant="small" weight="semibold" tone="accent" style={styles.flex}>
              {profile.kitchens.length <= 3 ? kitchenList(profile.kitchens) : copy.kitchens.summary(profile.kitchens.length)}
            </AppText>
          </View>
        ) : null}
        <TextLink inline testID="edit-personal" label={copy.personal.edit} onPress={() => router.push('/settings/personal')} />
      </Card>

      <Card testID="plan-summary">
        <View style={styles.planTop}>
          <View style={styles.goalIcon}>
            <Icon name={GOAL_ICON[profile.goal]} tint={color.accent} />
          </View>
          <AppText variant="bodyLarge" weight="semibold" style={styles.flex}>
            {copy.setup.goals[profile.goal].label}
          </AppText>
        </View>
        <View style={styles.planStats}>
          <View style={styles.flex}>
            <AppText variant="headline" weight="bold" tone="energy">
              {formatNumber(targets.calories)}
            </AppText>
            <AppText variant="small" weight="semibold" tone="secondary">
              {targets.mode === 'max' ? copy.settings.maxCaption : copy.settings.targetCaption}
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText variant="headline" weight="bold" tone="protein">
              {formatGrams(targets.proteinG)}
            </AppText>
            <AppText variant="small" weight="semibold" tone="secondary">
              {copy.settings.proteinCaption}
            </AppText>
          </View>
        </View>
        {paceApplies(profile) && profile.targetWeightKg !== null ? (
          <>
            <AppText testID="summary-target">
              {copy.pace.summaryTarget(formatTarget(profile.targetWeightKg, profile.unitPreference), profile.unitPreference === 'imperial' ? copy.setup.unitLb : copy.setup.unitKg)}
            </AppText>
            <AppText>{copy.pace.summaryPace(copy.pace.names[profile.pace])}</AppText>
          </>
        ) : null}
        <TextLink inline testID="edit-plan" label={copy.settings.editPlan} onPress={() => router.push('/settings/plan')} />
      </Card>

      <LinkGroup>
        <PlusRow />
        <InviteRow />
      </LinkGroup>

      <Section title={copy.settings.thingsSection}>
        <LinkGroup>
          <LinkRow testID="open-cookbook" icon="book-outline" title={copy.cookbook.open} line={copy.cookbook.openDetail(cookbook.length)} onPress={() => router.push('/cookbook')} />
          <LinkRow testID="open-photos" icon="images-outline" title={copy.photos.title} line={copy.photos.openDetail(photos.length)} lineTestID="settings-photos" onPress={() => router.push('/photos')} />
          <LinkRow testID="open-shopping" icon="cart-outline" title={copy.shopping.open} line={copy.shopping.openDetail(shoppingToGet)} onPress={() => router.push('/shopping')} />
          <LinkRow testID="open-week" icon="calendar-outline" title={copy.weekPlan.open} line={copy.weekPlan.openDetail(planned)} onPress={() => router.push('/week')} />
          <LinkRow testID="open-learned" icon="bulb-outline" title={copy.learned.open} line={copy.learned.knowYou(Math.round(learned.taste.known * 100))} onPress={() => router.push('/learned')} />
        </LinkGroup>
      </Section>

      {/* Each opens its own short page, and says here how it's set now. */}
      <Section title={copy.settings.preferencesSection}>
        <LinkGroup>
          <LinkRow
            testID="open-look"
            icon="color-palette-outline"
            title={copy.settings.lookRow}
            line={numbersOff ? copy.calm.numbersOffTitle : copy.settings.lookLine(copy.settings.appLooks[wornLook()], copy.settings.lookLeads[profile.calorieView], copy.settings.lookStyles[profile.homeStyle])}
            onPress={() => router.push('/settings/look')}
          />
          <LinkRow testID="open-reminders" icon="notifications-outline" title={copy.settings.remindersRow} line={copy.settings.remindersLine(profile.reminderEnabled, soundsOn)} onPress={() => router.push('/settings/reminders')} />
          <LinkRow
            testID="open-feel-good"
            icon="heart-outline"
            title={copy.feelGood.settingsTitle}
            line={feelGoodLine}
            onPress={() => router.push('/settings/feel-good')}
          />
          <LinkRow testID="open-preferences" icon="options-outline" title={copy.settings.generalRow} line={copy.settings.generalLine(copy.settings.languages[language.choice], copy.setup.units[profile.unitPreference])} onPress={() => router.push('/settings/preferences')} />
          {Platform.OS === 'web' ? null : (
            <LinkRow
              testID="open-siri"
              icon={Platform.OS === 'ios' ? 'watch-outline' : 'apps-outline'}
              title={Platform.OS === 'ios' ? copy.siri.settings.row : copy.siri.settings.quickTitle}
              line={Platform.OS === 'ios' ? copy.siri.settings.rowHint : copy.siri.settings.rowHintAndroid}
              onPress={() => router.push('/settings/siri')}
            />
          )}
        </LinkGroup>
      </Section>

      <Section title={copy.settings.accountSection}>
        {isGuest ? (
          <AppText>{copy.settings.guestLine}</AppText>
        ) : (
          <View style={styles.group}>
            <AppText testID="signed-in-as">{session.email ? copy.settings.signedInAs(session.email) : copy.settings.signedIn}</AppText>
            <TextLink inline testID="sign-out" label={copy.settings.signOut} disabled={signingOut} onPress={() => void onSignOut()} />
          </View>
        )}
        <TextLink inline testID="settings-support" label={copy.calm.supportLink} onPress={() => router.push({ pathname: '/support', params: { from: 'settings' } })} />
        <TextLink inline testID="privacy" label={copy.settings.privacy} onPress={() => router.push('/privacy')} />
        <TextLink inline testID="terms" label={copy.settings.terms} onPress={() => router.push('/terms')} />
        <TextLink inline tone="muted" testID="delete-account" label={copy.settings.deleteAccount} onPress={() => setConfirmDelete(true)} />
      </Section>
    </Screen>
  );
}

const styles = sheet(() => ({
  group: { gap: spacing.sm, alignItems: 'flex-start' },
  kitchensLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  goalIcon: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.md, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' },
  planStats: { flexDirection: 'row', gap: spacing.lg, paddingVertical: spacing.sm },
  flex: { flex: 1 },
}));

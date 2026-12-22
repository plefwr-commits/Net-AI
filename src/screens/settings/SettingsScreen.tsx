// Settings: the plan (with its numbers), units, the meal reminder, the account,
// the privacy policy and terms (Stage 42 screens), and Delete account (asks once, then deletes everything).

import { addDays, isoWeekday, toAppDay } from '@core/days.ts';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { slotKeys } from '@core/mealSlots.ts';
import { levelFor, allXp } from '@core/levels.ts';
import { computeTargets } from '@core/nutrition.ts';
import { paceApplies } from '@core/pace.ts';
import { BURN_SHARE_OPTIONS, DEFAULT_BURN_SHARE } from '@core/workouts.ts';
import type { Goal, UnitPreference } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId, useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { LinkGroup } from '@/components/LinkRow.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { useMealPhotos } from '@/photos/mealPhotos.ts';
import { plusActiveNow } from '@/plus/plus.ts';
import { InviteRow } from '@/screens/invites/InviteRow.tsx';
import { PlusRow } from '@/screens/plus/PlusRow.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { useCookbook } from '@/cook/cookbook.ts';
import { useShoppingList } from '@/cook/shoppingList.ts';
import { usePlan } from '@/cook/weekPlan.ts';
import { useTaste } from '@/learn/taste.ts';
import { copy, formatClock, formatGrams, formatNumber } from '@/copy/en-US.ts';
import { LANGUAGE_CHOICES, recentLanguageSwitch, setLanguageChoice, useLanguage } from '@/copy/language.ts';
import { startFresh } from '@/lib/navigation.ts';
import { appNow } from '@/lib/time.ts';
import { kitchenList } from '@/profile/kitchens.ts';
import { useProfile } from '@/profile/profile.ts';
import { deleteAccount, signOut } from '@/settings/account.ts';
import { nextNudgeStore, useCoachNudgesOn } from '@/reminders/coachNudgePrefs.ts';
import { useComebackNotesOn } from '@/reminders/comebackNotePrefs.ts';
import { expoNotifier, openPhoneSettings, resyncReminders, setCoachNudges, setComebackNotes, turnOnReminders } from '@/reminders/index.ts';
import { setSlotReminder, useReminderSlots, useSlotsOff } from '@/reminders/slotPrefs.ts';
import { formatTarget } from '@/settings/plan.ts';
import { useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useOutboxOps } from '@/offline/index.ts';
import type { CalorieView, HomeStyle } from '@/theme/look.ts';
import type { ThemeName } from '@/theme/tokens.ts';

import { playSound, setSoundsOn, useSoundsOn } from '@/lib/sounds.ts';
import { setNumbersOff, useNumbersOff } from '@/calm/calm.ts';
import { setGlp1, useGlp1 } from '@/glp1/glp1.ts';
import { setCycle, useCycle } from '@/cycle/cycle.ts';
import { connectHealth, disconnectHealth, useHealth } from '@/health/health.ts';
import { sourceName } from '@/screens/health/HealthSync.tsx';

import { LookPicker } from './LookPicker.tsx';
import { WidgetCard } from './WidgetCard.tsx';
import { savePreferences } from '@/settings/preferences.ts';
import { useStore } from '@/state/store.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const UNITS: UnitPreference[] = ['imperial', 'metric'];
const GOAL_ICON: Record<Goal, IconName> = { lose: 'trending-down', maintain: 'pause', gain: 'trending-up' };

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** When the next nudge comes: "12:30pm", or "Tuesday 8am" on another day. */
function nudgeWhen(at: Date, timeZone: string, today: string): string {
  const when = toAppDay(at.getTime(), timeZone);
  const clock = formatClock(when.minutes);
  if (when.date === today) return clock;
  if (when.date === addDays(today, 1)) return copy.settings.nudgeTomorrow(clock);
  return copy.settings.nudgeDay(copy.weekdays[isoWeekday(when.date) - 1], clock);
}

export function SettingsScreen({ inTab = false }: { inTab?: boolean }) {
  const profile = useProfile();
  const session = useSession();
  const language = useLanguage();
  const justSwitched = recentLanguageSwitch() !== null;
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [remindersBlocked, setRemindersBlocked] = useState(false);
  const remindersOn = profile?.reminderEnabled === true;
  const slots = useReminderSlots();
  const soundsOn = useSoundsOn();
  const numbersOff = useNumbersOff();
  const [numbersNote, setNumbersNote] = useState<string | null>(null);
  const glp1 = useGlp1();
  const cycle = useCycle();
  const health = useHealth();
  const homeData = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(60_000);
  const slotsOff = useSlotsOff();
  const coachNudgesOn = useCoachNudgesOn();
  const comebackNotesOn = useComebackNotesOn();
  const nextNudge = useStore(nextNudgeStore);
  const cookbook = useCookbook();
  const { photos } = useMealPhotos();
  const shoppingToGet = useShoppingList().filter((i) => !i.checked).length;
  const learned = useTaste();
  const todayDate = toAppDay(nowMs, timeZone).date;
  const planned = usePlan(todayDate).filter((d) => !d.cooked && d.date >= todayDate).length;

  // Reminders are on here but the phone blocks them: say so.
  useEffect(() => {
    if (!remindersOn) return;
    let active = true;
    void expoNotifier
      .permission()
      .then((p) => {
        if (active) setRemindersBlocked(p === 'denied');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [remindersOn]);

  if (!profile) return <Redirect href="/" />;
  const targets = computeTargets(profile, appNow().date);
  const isGuest = session.isGuest;

  async function save(patch: Parameters<typeof savePreferences>[0]): Promise<boolean> {
    setSaveFailed(false);
    const ok = await savePreferences(patch);
    if (!ok) setSaveFailed(true);
    return ok;
  }

  async function setHomeStyle(next: HomeStyle) {
    if (!profile || next === profile.homeStyle) return;
    if (await save({ homeStyle: next })) track('home_style_set', { style: next });
  }

  async function setCalorieView(next: CalorieView) {
    if (!profile || next === profile.calorieView) return;
    if (await save({ calorieView: next })) track('calorie_view_set', { view: next });
  }

  async function setTheme(next: ThemeName) {
    if (!profile || next === profile.theme) return;
    if (await save({ theme: next })) track('theme_set', { theme: next });
  }

  async function setBurnShare(next: number) {
    if (!profile) return;
    const from = profile.burnShare ?? DEFAULT_BURN_SHARE;
    if (next === from) return;
    if (await save({ burnShare: next })) track('burn_share_changed', { from, to: next });
  }

  async function setReminders(on: boolean) {
    if (!(await save({ reminderEnabled: on }))) return;
    if (on) setRemindersBlocked((await turnOnReminders()) === 'blocked');
    else {
      setRemindersBlocked(false);
      void resyncReminders();
    }
  }

  async function setSlot(key: string, on: boolean) {
    await setSlotReminder(currentUserId(), key, on);
    void resyncReminders();
  }

  async function onDelete() {
    setDeleting(true);
    setDeleteFailed(false);
    const result = await deleteAccount();
    setDeleting(false);
    if (result === 'deleted') startFresh('/setup/goal');
    else setDeleteFailed(true);
  }

  async function onSignOut() {
    setSigningOut(true);
    await signOut();
    startFresh('/setup/goal');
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
        <AppText variant="headline" weight="bold" accessibilityRole="header">
          {copy.settings.deleteTitle}
        </AppText>
        <AppText tone="secondary">{copy.settings.deleteBody}</AppText>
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
      footer={
        isGuest || !inTab ? (
          <>
            {isGuest ? <PrimaryButton testID="sign-up" label={copy.settings.signUp} onPress={() => router.push('/sign-in')} /> : null}
            {inTab ? null : <TextLink label={copy.settings.back} onPress={goBack} />}
          </>
        ) : undefined
      }
    >
      <AppText variant="headline" weight="bold" accessibilityRole="header">
        {copy.settings.title}
      </AppText>

      <LinkGroup>
        <PlusRow />
        <InviteRow />
      </LinkGroup>

      <View style={styles.section}>
        <SectionLabel>{copy.personal.title}</SectionLabel>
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
        <Pressable
          testID="open-cookbook"
          accessibilityRole="button"
          onPress={() => router.push('/cookbook')}
          style={({ pressed }) => [styles.cookbookRow, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name="book" tint={color.protein} />
          <View style={styles.flex}>
            <AppText weight="semibold">{copy.cookbook.open}</AppText>
            <AppText variant="small" tone="secondary">
              {copy.cookbook.openDetail(cookbook.length)}
            </AppText>
          </View>
          <Icon name="chevron-forward" tint={color.protein} />
        </Pressable>
        <Pressable
          testID="open-photos"
          accessibilityRole="button"
          onPress={() => router.push('/photos')}
          style={({ pressed }) => [styles.cookbookRow, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name="images" tint={color.protein} />
          <View style={styles.flex}>
            <AppText weight="semibold">{copy.photos.title}</AppText>
            <AppText variant="small" tone="secondary" testID="settings-photos">
              {copy.photos.openDetail(photos.length)}
            </AppText>
          </View>
          <Icon name="chevron-forward" tint={color.protein} />
        </Pressable>
        <Pressable
          testID="open-shopping"
          accessibilityRole="button"
          onPress={() => router.push('/shopping')}
          style={({ pressed }) => [styles.cookbookRow, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name="cart" tint={color.protein} />
          <View style={styles.flex}>
            <AppText weight="semibold">{copy.shopping.open}</AppText>
            <AppText variant="small" tone="secondary">
              {copy.shopping.openDetail(shoppingToGet)}
            </AppText>
          </View>
          <Icon name="chevron-forward" tint={color.protein} />
        </Pressable>
        <Pressable
          testID="open-week"
          accessibilityRole="button"
          onPress={() => router.push('/week')}
          style={({ pressed }) => [styles.cookbookRow, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name="calendar" tint={color.protein} />
          <View style={styles.flex}>
            <AppText weight="semibold">{copy.weekPlan.open}</AppText>
            <AppText variant="small" tone="secondary">
              {copy.weekPlan.openDetail(planned)}
            </AppText>
          </View>
          <Icon name="chevron-forward" tint={color.protein} />
        </Pressable>
        <Pressable
          testID="open-learned"
          accessibilityRole="button"
          onPress={() => router.push('/learned')}
          style={({ pressed }) => [styles.cookbookRow, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name="bulb" tint={color.swap} />
          <View style={styles.flex}>
            <AppText weight="semibold">{copy.learned.open}</AppText>
            <AppText variant="small" tone="secondary">
              {copy.learned.openDetail(Math.round(learned.taste.known * 100))}
            </AppText>
          </View>
          <Icon name="chevron-forward" tint={color.swap} />
        </Pressable>
        <Pressable
          testID="open-report"
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/report', params: { from: 'settings' } })}
          style={({ pressed }) => [styles.cookbookRow, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name="document-text" tint={color.accent} />
          <View style={styles.flex}>
            <AppText weight="semibold">{copy.report.settingsRow}</AppText>
            <AppText variant="small" tone="secondary">
              {copy.report.settingsHint}
            </AppText>
          </View>
          <Icon name="chevron-forward" tint={color.accent} />
        </Pressable>
        {Platform.OS === 'web' ? null : (
          <Pressable
            testID="open-siri"
            accessibilityRole="button"
            onPress={() => router.push('/settings/siri')}
            style={({ pressed }) => [styles.cookbookRow, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name={Platform.OS === 'ios' ? 'watch' : 'apps'} tint={color.swap} />
            <View style={styles.flex}>
              <AppText weight="semibold">{Platform.OS === 'ios' ? copy.siri.settings.row : copy.siri.settings.quickTitle}</AppText>
              <AppText variant="small" tone="secondary">
                {Platform.OS === 'ios' ? copy.siri.settings.rowHint : copy.siri.settings.rowHintAndroid}
              </AppText>
            </View>
            <Icon name="chevron-forward" tint={color.swap} />
          </Pressable>
        )}
      </View>

      <View style={styles.section}>
        <SectionLabel>{copy.settings.planSection}</SectionLabel>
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
      </View>

      <View style={styles.section}>
        <SectionLabel>{copy.settings.lookSection}</SectionLabel>
        <LookPicker
          homeStyle={profile.homeStyle}
          calorieView={profile.calorieView}
          onCalorieView={(v) => void setCalorieView(v)}
          theme={profile.theme}
          level={levelFor(allXp(homeNow(profile, homeData.server, ops, timeZone).merged)).level}
          onStyle={(v) => void setHomeStyle(v)}
          onTheme={(v) => void setTheme(v)}
        />
        {/* Stage 45: log with no calories or grams, and a way to find support. */}
        <Toggle
          testID="numbers-off-toggle"
          label={copy.calm.numbersOffTitle}
          detail={`${copy.calm.numbersOffBody} ${copy.calm.numbersOffNote}`}
          value={numbersOff}
          onChange={(on) => {
            void setNumbersOff(on, 'settings');
            setNumbersNote(on ? copy.calm.turnedOff : copy.calm.turnedOn);
          }}
        />
        {numbersNote ? (
          <AppText variant="small" weight="semibold" tone="protein" testID="numbers-off-note">
            {numbersNote}
          </AppText>
        ) : null}
        <TextLink inline testID="settings-support" label={copy.calm.supportLink} onPress={() => router.push({ pathname: '/support', params: { from: 'settings' } })} />
        {/* Stage 46: the GLP-1 companion (kept on the phone, never sent; no event either). */}
        <Toggle
          testID="glp1-toggle"
          label={copy.glp1.title}
          detail={`${copy.glp1.settingBody} ${copy.glp1.settingNote}`}
          value={glp1.on}
          onChange={(on) => {
            void setGlp1({ on });
            if (on) router.push('/glp1');
          }}
        />
        {glp1.on ? <TextLink inline testID="settings-glp1-open" label={copy.glp1.open} onPress={() => router.push('/glp1')} /> : null}
        {/* Stage 47: cycle-aware mode (kept on the phone, never sent; no event either). Paused while pregnant or breastfeeding. */}
        {profile?.pregnantOrBreastfeeding ? (
          <AppText variant="small" tone="secondary" testID="cycle-paused-setting">
            {copy.cycle.paused}
          </AppText>
        ) : (
          <>
            <Toggle
              testID="cycle-toggle"
              label={copy.cycle.title}
              detail={`${copy.cycle.settingBody} ${copy.cycle.settingNote}`}
              value={cycle.on}
              onChange={(on) => {
                void setCycle({ on });
                if (on) router.push('/cycle');
              }}
            />
            {cycle.on ? <TextLink inline testID="settings-cycle-open" label={copy.cycle.open} onPress={() => router.push('/cycle')} /> : null}
          </>
        )}
      </View>

      <WidgetCard />

      <View style={styles.section}>
        <SectionLabel>{copy.settings.preferencesSection}</SectionLabel>
        <View style={styles.units}>
          <AppText variant="small" weight="semibold">
            {copy.settings.languageLabel}
          </AppText>
          <Segmented
            testID="settings-language"
            options={LANGUAGE_CHOICES.map((choice) => ({ value: choice, label: copy.settings.languages[choice] }))}
            value={language.choice}
            onChange={(choice) => {
              track('language_set', { choice, language: choice === 'auto' ? language.language : choice });
              void setLanguageChoice(choice);
            }}
          />
          {justSwitched ? (
            <FadeIn>
              <AppText variant="caption" tone="accent" weight="semibold" testID="settings-language-switched">
                {copy.settings.languageSwitched}
              </AppText>
            </FadeIn>
          ) : (
            <AppText variant="caption" tone="secondary">
              {copy.settings.languageDetail}
            </AppText>
          )}
        </View>
        <View style={styles.units}>
          <AppText variant="small" weight="semibold">
            {copy.setup.unitsLabel}
          </AppText>
          <Segmented
            testID="settings-units"
            options={UNITS.map((u) => ({ value: u, label: copy.setup.units[u] }))}
            value={profile.unitPreference}
            onChange={(unitPreference) => void save({ unitPreference })}
          />
        </View>
        <View style={styles.units}>
          <AppText variant="small" weight="semibold">
            {copy.settings.burnShareLabel}
          </AppText>
          <Segmented
            testID="burn-share"
            options={BURN_SHARE_OPTIONS.map((v) => ({ value: String(v), label: copy.settings.burnShareOptions[v] }))}
            value={String(BURN_SHARE_OPTIONS.find((v) => v === profile.burnShare) ?? DEFAULT_BURN_SHARE)}
            onChange={(v) => void setBurnShare(Number(v))}
          />
          <AppText variant="caption" tone="secondary">
            {copy.settings.burnShareDetail}
          </AppText>
        </View>
        {health.available ? (
          <Toggle
            testID="health-toggle"
            label={copy.healthSync.settingsTitle}
            detail={health.connected ? `${copy.healthSync.settingsLine(sourceName())} ${copy.healthSync.settingsHint(sourceName())}` : copy.healthSync.connect(sourceName())}
            value={health.connected}
            onChange={(on) => {
              if (on) void connectHealth(todayDate);
              else disconnectHealth();
            }}
          />
        ) : null}
        <Toggle
          testID="sounds-toggle"
          label={copy.settings.soundsLabel}
          detail={copy.settings.soundsDetail}
          value={soundsOn}
          onChange={(on) => {
            void setSoundsOn(on);
            if (on) playSound('quest');
          }}
        />
        <Toggle
          testID="reminder-toggle"
          label={copy.settings.reminderLabel}
          detail={copy.settings.reminderDetail}
          value={profile.reminderEnabled}
          onChange={(on) => void setReminders(on)}
        />
        {remindersOn && slots.length > 0 ? (
          <View style={styles.slots} testID="reminder-slots">
            <AppText variant="caption" tone="secondary">
              {copy.settings.slotsCaption}
            </AppText>
            {slotKeys(slots).map((key, i) => (
              <Toggle
                key={key}
                testID={`slot-toggle-${key}`}
                label={copy.settings.slotToggle(copy.settings.slotNames[slots[i].name], formatClock(slots[i].start))}
                value={!slotsOff.includes(key)}
                onChange={(on) => void setSlot(key, on)}
              />
            ))}
          </View>
        ) : null}
        {remindersOn ? (
          <View style={styles.slots}>
            <Toggle
              testID="coach-nudges-toggle"
              label={copy.settings.coachNudgesLabel}
              detail={copy.settings.coachNudgesDetail}
              value={coachNudgesOn}
              onChange={(on) => void setCoachNudges(on)}
            />
            {coachNudgesOn && nextNudge ? (
              <AppText variant="small" tone="secondary" testID="next-nudge">
                {copy.settings.nextNudge(nudgeWhen(nextNudge.at, timeZone, todayDate), nextNudge.title, nextNudge.body)}
              </AppText>
            ) : null}
            <Toggle
              testID="comeback-notes-toggle"
              label={copy.comeback.notesLabel}
              detail={copy.comeback.notesDetail}
              value={comebackNotesOn}
              onChange={(on) => void setComebackNotes(on)}
            />
          </View>
        ) : null}
        {remindersOn && remindersBlocked ? (
          <View style={styles.group}>
            <AppText variant="small" tone="secondary" testID="reminders-blocked">
              {copy.settings.remindersBlocked}
            </AppText>
            <TextLink inline testID="open-phone-settings" label={copy.settings.openPhoneSettings} onPress={openPhoneSettings} />
          </View>
        ) : null}
        {saveFailed ? (
          <AppText variant="small" tone="secondary" testID="save-failed">
            {copy.settings.saveFailed}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionLabel>{copy.settings.accountSection}</SectionLabel>
        {isGuest ? (
          <AppText>{copy.settings.guestLine}</AppText>
        ) : (
          <View style={styles.group}>
            <AppText testID="signed-in-as">{session.email ? copy.settings.signedInAs(session.email) : copy.settings.signedIn}</AppText>
            <TextLink inline testID="sign-out" label={copy.settings.signOut} disabled={signingOut} onPress={() => void onSignOut()} />
          </View>
        )}
        <TextLink inline testID="privacy" label={copy.settings.privacy} onPress={() => router.push('/privacy')} />
        <TextLink inline testID="terms" label={copy.settings.terms} onPress={() => router.push('/terms')} />
        <TextLink inline tone="muted" testID="delete-account" label={copy.settings.deleteAccount} onPress={() => setConfirmDelete(true)} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  group: { gap: spacing.sm, alignItems: 'flex-start' },
  kitchensLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  units: { gap: spacing.sm },
  slots: { gap: spacing.xs, paddingLeft: spacing.md, borderLeftWidth: size.borderWidth, borderLeftColor: color.accentSoft, borderRadius: radius.sm },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  goalIcon: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.md, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' },
  planStats: { flexDirection: 'row', gap: spacing.lg, paddingVertical: spacing.sm },
  flex: { flex: 1 },
  cookbookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touchMin,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
});

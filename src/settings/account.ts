// Sign out and Delete account, and clearing the user's data from the phone.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { analytics } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { clearCachedHome } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { earlierLogStore, lastLogStore, momentTriggerStore } from '@/meals/mealActions.ts';
import { nudgeDismissedStore } from '@/personal/nudge.ts';
import { waterStore } from '@/health/water.ts';
import { newBestStore } from '@/workouts/workoutActions.ts';
import { momentStore } from '@/moments/momentStore.ts';
import { forgetOutbox, getOutbox } from '@/offline/index.ts';
import { clearCachedProfile } from '@/profile/profile.ts';
import { resetBadgeState } from '@/badges/badgeState.ts';
import { resetLevelState } from '@/levels/levelState.ts';
import { clearCoachNudgePrefs } from '@/reminders/coachNudgePrefs.ts';
import { clearComebackNotePrefs } from '@/reminders/comebackNotePrefs.ts';
import { clearSpots } from '@/eatingOut/spots.ts';
import { clearLastMenu } from '@/menu/menuScan.ts';
import { resetSlotPrefs } from '@/reminders/slotPrefs.ts';
import { resetDraft } from '@/screens/setup/draftStore.ts';
import { handsFreeStore } from '@/cook/chefStore.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearShoppingList } from '@/cook/shoppingList.ts';
import { clearPlan } from '@/cook/weekPlan.ts';
import { clearCheckins } from '@/checkin/dayCheckin.ts';
import { clearHealth } from '@/health/health.ts';
import { clearWrappedSeen } from '@/wrapped/weekWrapped.ts';
import { clearSeasonState } from '@/seasons/seasonState.ts';
import { clearCrewState } from '@/crews/crews.ts';
import { clearGrocery } from '@/grocery/grocery.ts';
import { clearCoach } from '@/coach/coachChat.ts';
import { clearCoachMemory } from '@/coach/coachMemory.ts';
import { clearLearning } from '@/learn/taste.ts';
import { clearCalm } from '@/calm/calm.ts';
import { clearGlp1 } from '@/glp1/glp1.ts';
import { clearCycle } from '@/cycle/cycle.ts';
import { clearBaby } from '@/baby/baby.ts';
import { clearHerMeals } from '@/meal/herMeals.ts';
import { clearMove } from '@/move/move.ts';
import { clearChanges } from '@/perimenopause/perimenopause.ts';
import { clearRecovery } from '@/recovery/recovery.ts';
import { clearPrices } from '@/value/prices.ts';
import { clearPlus } from '@/plus/plus.ts';
import { clearFeel } from '@/feel/feel.ts';
import { clearFeelGood } from '@/feelGood/feelGood.ts';
import { clearKind } from '@/kind/kind.ts';
import { clearFirstWeek } from '@/firstWeek/firstWeek.ts';
import { clearComeback } from '@/comeback/comeback.ts';
import { clearFreezes } from '@/freezes/freezes.ts';
import { clearInvites } from '@/invites/invites.ts';
import { reportMaker } from '@/report/makeReport';
import { clearReportPrefs } from '@/report/reportPrefs.ts';
import { clearSiriRequests } from '@/siri/handled.ts';
import { clearMealExtras } from '@/meals/mealExtras.ts';
import { clearScanFixes } from '@/log/scanFixes.ts';
import { clearMealPhotos } from '@/photos/mealPhotos.ts';
import { clearAppLook } from '@/theme/appLook.ts';
import { clearVoice } from '@/copy/voice.ts';
import { clearVisitPrefs } from '@/visit/visitPrefs.ts';
import { clearDinner } from '@/dinner/dinner.ts';
import { clearWhy } from '@/why/why.ts';
import { clearWeekTests } from '@/why/weekTests.ts';
import { clearGifts } from '@/rewards/gifts.ts';
import { weekTold } from '@/progress/weekTold.ts';

/** With the account gone, nothing kept for it stays on the phone, however small: a day's water glasses, a level, a reminder time. */
async function sweep(userId: string): Promise<void> {
  const keys = await AsyncStorage.getAllKeys().catch(() => []);
  await Promise.all(keys.filter((k) => k.startsWith('net-ai/') && k.split('/').includes(userId)).map((k) => AsyncStorage.removeItem(k).catch(() => {})));
}

async function clearLocalUserData(userId: string | null, options: { eraseOutbox: boolean }): Promise<void> {
  await clearCachedProfile(userId);
  await clearCachedHome(userId);
  if (userId) await forgetOutbox(userId, { erase: options.eraseOutbox });
  await clearShoppingList(userId, { erase: options.eraseOutbox });
  await clearMealExtras(userId, { erase: options.eraseOutbox });
  await clearScanFixes(userId, { erase: options.eraseOutbox });
  await clearPlan(userId, { erase: options.eraseOutbox });
  await clearCheckins(userId, { erase: options.eraseOutbox });
  await clearHealth(userId, { erase: options.eraseOutbox });
  await clearWrappedSeen(userId, { erase: options.eraseOutbox });
  await clearSeasonState(userId, { erase: options.eraseOutbox });
  await clearCrewState(userId, { erase: options.eraseOutbox });
  await clearGrocery(userId, { erase: options.eraseOutbox });
  await clearCoach(userId, { erase: options.eraseOutbox });
  await clearCoachMemory(userId, { erase: options.eraseOutbox });
  await clearLearning(userId, { erase: options.eraseOutbox });
  await clearFeel(userId, { erase: options.eraseOutbox });
  await clearFeelGood(userId, { erase: options.eraseOutbox });
  await clearKind(userId, { erase: options.eraseOutbox });
  await clearCalm(userId, { erase: options.eraseOutbox });
  await clearGlp1(userId, { erase: options.eraseOutbox });
  await clearCycle(userId, { erase: options.eraseOutbox });
  await clearChanges(userId, { erase: options.eraseOutbox });
  await clearBaby(userId, { erase: options.eraseOutbox });
  await clearMove(userId, { erase: options.eraseOutbox });
  await clearHerMeals(userId, { erase: options.eraseOutbox });
  await clearRecovery(userId, { erase: options.eraseOutbox });
  await clearPrices(userId, { erase: options.eraseOutbox });
  await clearPlus(userId, { erase: options.eraseOutbox });
  await clearFirstWeek(userId, { erase: options.eraseOutbox });
  await clearComeback(userId, { erase: options.eraseOutbox });
  await clearFreezes(userId, { erase: options.eraseOutbox });
  await clearInvites(userId, { erase: options.eraseOutbox });
  await clearReportPrefs(userId, { erase: options.eraseOutbox });
  await clearVisitPrefs(userId, { erase: options.eraseOutbox });
  await clearWhy(userId, { erase: options.eraseOutbox });
  await clearWeekTests(userId, { erase: options.eraseOutbox });
  await clearGifts(userId, { erase: options.eraseOutbox });
  weekTold(null);
  await clearDinner(userId, { erase: options.eraseOutbox });
  // The PDFs of either page are copies, so they go whoever signs in next.
  reportMaker.forget();
  await clearSiriRequests({ erase: options.eraseOutbox });
  await clearCoachNudgePrefs(userId, { erase: options.eraseOutbox });
  await clearComebackNotePrefs(userId, { erase: options.eraseOutbox });
  await clearSpots(userId, { erase: options.eraseOutbox });
  await clearLastMenu(userId, { erase: options.eraseOutbox });
  await clearMealPhotos(userId, { erase: options.eraseOutbox });
  momentStore.set(null);
  lastLogStore.set(null);
  earlierLogStore.set(null);
  newBestStore.set(null);
  handsFreeStore.set(false);
  chefSessionStore.set(null);
  nudgeDismissedStore.set(null);
  waterStore.set({ date: null, glasses: 0 });
  momentTriggerStore.set(null);
  resetDraft();
  resetSlotPrefs();
  resetLevelState();
  resetBadgeState();
  await Promise.all([clearAppLook({ erase: options.eraseOutbox }), clearVoice({ erase: options.eraseOutbox })]);
  if (userId && options.eraseOutbox) await sweep(userId);
  // Back to the start: Setup, or sign in again.
  bootStore.set({ ready: true, hasProfile: false });
}

/**
 * Signs out of this phone. Unsaved meals are sent first if possible; any that
 * can't be stay on the phone and send at the next sign-in.
 */
export async function signOut(): Promise<void> {
  const userId = currentUserId();
  await Promise.allSettled([getOutbox()?.flush(), analytics().flush()]);
  try {
    await getSupabase().auth.signOut();
  } catch {
    await getSupabase().auth.signOut({ scope: 'local' });
  }
  await clearLocalUserData(userId, { eraseOutbox: false });
}

/** Permanently deletes the account and everything in it, then clears the phone. */
export async function deleteAccount(): Promise<'deleted' | 'failed'> {
  const userId = currentUserId();
  try {
    const { data, error } = await getSupabase().functions.invoke('delete-account', { body: {} });
    if (error || data?.status !== 'deleted') return 'failed';
  } catch {
    return 'failed';
  }
  // The user no longer exists on the server, so only the local session is cleared.
  await getSupabase().auth.signOut({ scope: 'local' });
  await clearLocalUserData(userId, { eraseOutbox: true });
  return 'deleted';
}

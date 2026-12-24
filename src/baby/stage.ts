// Better help 3: saying where she is also keeps the rest of the app in step: her
// plan (pregnant or breastfeeding, never Lose), and the help she's chosen.

import type { BabyPlan } from '@core/baby.ts';
import { isGoalAvailable, pregnancyQuestionApplies } from '@core/eligibility.ts';
import { reconcilePlan } from '@core/targetWeight.ts';

import { currentUserId } from '@/auth/session.ts';
import { setCycle } from '@/cycle/cycle.ts';
import { feelGoodStore, loadFeelGood, setHelpTopics } from '@/feelGood/feelGood.ts';
import { cacheProfile, type Profile, profileStore } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { isUnchanged } from '@/settings/plan.ts';

import { babyStore, loadBaby, setBabyPlan } from './baby.ts';

/** Her plan with this stage in it, or null when it already says so (or the question isn't for them). */
export function profileForStage(profile: Profile, plan: BabyPlan): Profile | null {
  if (!pregnancyQuestionApplies(profile.sex)) return null;
  const on = plan.kind === 'expecting' || (plan.kind === 'born' && plan.feeding);
  const next: Profile = { ...profile, pregnantOrBreastfeeding: on, goal: isGoalAvailable(profile.goal, on) ? profile.goal : 'maintain' };
  const settled = reconcilePlan(next, profile).plan;
  return isUnchanged(settled, profile) ? null : settled;
}

/** Brings her plan in line with the stage she's in. False when it couldn't be saved; the page then says so and offers it again. */
export async function fitPlanToStage(plan: BabyPlan): Promise<boolean> {
  const profile = profileStore.get();
  const next = profile ? profileForStage(profile, plan) : null;
  if (!next) return true;
  const userId = currentUserId();
  if (!userId) return false;
  try {
    await cacheProfile(await saveProfile(userId, next));
    return true;
  } catch {
    return false;
  }
}

/**
 * Her plan has just been changed to say pregnant or breastfeeding: the help for it
 * comes along, and a page put away after the last time starts over. Someone who was
 * never asked what they'd like help with is asked on Today, so nothing is chosen for them.
 */
export async function planTurnedOn(): Promise<void> {
  await Promise.all([loadBaby(), loadFeelGood()]);
  if (babyStore.get().plan?.kind === 'ended') await setBabyPlan(null);
  const { asked, topics } = feelGoodStore.get();
  if (asked && !topics.includes('baby')) await setHelpTopics([...topics, 'baby']);
}

/** Saves where she is, then the help that goes with it, then her plan. */
export async function saveStage(plan: BabyPlan): Promise<boolean> {
  await setBabyPlan(plan);
  await loadFeelGood();
  const { topics } = feelGoodStore.get();
  if (plan.kind === 'ended') {
    if (topics.includes('baby')) await setHelpTopics(topics.filter((t) => t !== 'baby'));
    // Its dates are from before the pregnancy: it would only say a period is late. She turns it back on when she wants to.
    await setCycle({ on: false });
  } else if (!topics.includes('baby')) await setHelpTopics([...topics, 'baby']);
  return fitPlanToStage(plan);
}

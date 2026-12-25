// Analytics events. The app sends them through track(event, props); some are
// written by Edge Functions. The events table CHECK constraint lists the same
// names (a test keeps them in sync).

export const ANALYTICS_EVENTS = [
  'setup_done',
  'setup_blocked_age',
  'meal_logged',
  'what_fits_opened',
  'swap_opened',
  'swap_made',
  'protein_target_hit',
  'milestone_shown',
  'streak_freeze_used',
  'recap_viewed',
  'reminder_scheduled',
  'reminder_opened',
  'ai_limit_hit',
  'guest_scan_used',
  'signup_done',
  'underfueled_nudge_shown',
  'account_deleted',
  // Stage 2
  'pace_card_shown',
  'pace_card_dismissed',
  'pace_set',
  'pace_changed',
  'target_weight_set',
  'target_weight_rejected',
  'target_reached',
  'checkin_shown',
  'checkin_log_tapped',
  'checkin_dismissed',
  'coach_line_shown',
  'reminder_slot_detected',
  // Stage 3
  'activity_level_set',
  'workout_logged',
  'workout_deleted',
  'burn_share_changed',
  'meal_ideas_opened',
  'meal_ideas_dealt',
  'meal_idea_logged',
  // Stage 4
  'progress_viewed',
  // Stage 5
  'day_orb_opened',
  'home_style_set',
  'theme_set',
  'level_up',
  // Stage 6
  'quest_done',
  'quests_all_done',
  'badge_earned',
  // Stage 7
  'progress_shared',
  'week_challenge_done',
  // Stage 11
  'personal_set',
  'health_viewed',
  'health_detail_opened',
  'water_logged',
  // Stage 18
  'shopping_added',
  'shopping_done',
  // Stage 19 and 20
  'day_recap_viewed',
  'workout_ideas_made',
  'workout_idea_done',
  // Stage 22
  'plan_filled',
  'plan_shopped',
  // Stage 23
  'day_checkin_done',
  'day_mission_done',
  // Stage 26
  'health_connected',
  'health_steps_done',
  // Stage 27
  'wrapped_viewed',
  'wrapped_shared',
  // Stage 28
  'season_viewed',
  'season_tier_reached',
  // Stage 29
  'calorie_view_set',
  // Stage 30
  'crew_viewed',
  'crew_created',
  'crew_joined',
  'crew_left',
  'crew_cheer_sent',
  'crew_invite_shared',
  // Stage 31
  'grocery_store_set',
  'cart_run_started',
  'cart_run_done',
  // Stage 32
  'coach_opened',
  'coach_asked',
  'coach_action_tapped',
  // Stage 33
  'coach_move_used',
  'coach_vibe_set',
  'coach_quiz_done',
  // Stage 34
  'voice_started',
  'voice_parsed',
  'voice_logged',
  // Stage 35
  'coach_nudge_scheduled',
  'coach_nudges_set',
  'coach_stop_opened',
  'coach_stop_logged',
  // Stage 36
  'eating_out_opened',
  'eating_out_read',
  'eating_out_logged',
  // Stage 38
  'recipe_link_opened',
  'recipe_link_read',
  'recipe_link_saved',
  'recipe_link_cooked',
  'coach_memory_saved',
  'coach_memory_forgotten',
  'coach_memory_set',
  'coach_memory_opened',
  'coach_notes_viewed',
  'coach_experiment_started',
  'coach_experiment_done',
  'garden_opened',
  'garden_stage',
  'feel_checked',
  'lab_opened',
  'lab_started',
  'lab_result',
  'numbers_off_set',
  'fullness_checked',
  'care_shown',
  'care_action',
  'support_opened',
  'support_contact',
  // Stage 50: Net AI Plus.
  'plus_viewed',
  'plus_declined',
  'plus_started',
  'plus_price_claimed',
  'plus_restored',
  'plus_paid',
  'plus_cancelled',
  'plus_expired',
  // Stage 54: the first week.
  'first_week_started',
  'first_week_unlocked',
  'first_week_done',
  'first_week_skipped',
  // Stage 51: the report for a dietitian, doctor or trainer
  'report_opened',
  'report_made',
  'report_shared',
  'report_printed',
  'report_visit_set',
  // Stage 52: Siri, the Apple Watch and the app icon's quick actions
  'shortcut_used',
  'siri_settings_opened',
  // Stage 53: the app's language
  'language_set',
  // Stage 55: welcome back
  'comeback_welcomed',
  'comeback_done',
  'comeback_notes_set',
  // Stage 56: streak freezes you earn
  'freeze_earned',
  'freeze_saved_shown',
  'freezes_opened',
  // Stage 57: invite friends (invite_got_going comes from the server)
  'invite_opened',
  'invite_shared',
  'invite_redeemed',
  'invite_got_going',
  'plus_gift_started',
  // Menu Scan: how it went, never a dish's name or a photo
  'menu_scan_started',
  'menu_scan_succeeded',
  'menu_scan_failed',
  'menu_dish_logged',
] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

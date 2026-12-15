-- Stage 56: streak freezes you earn and keep. A freeze earned (how many are
-- held), the moment after one saved a streak (the streak and how many are
-- held), and the freezes sheet opened (from where). Freezes are worked out from
-- the days with a meal, and what the phone has celebrated stays on the phone,
-- so nothing new is stored. streak_freezes keeps its one row a week: the first
-- freeze used that week (more can be used now, and they're all still counted
-- from the days with a meal).

alter table public.events drop constraint events_event_check;
alter table public.events
  add constraint events_event_check check (event in (
    'setup_done', 'setup_blocked_age', 'meal_logged', 'what_fits_opened', 'swap_opened',
    'swap_made', 'protein_target_hit', 'milestone_shown', 'streak_freeze_used', 'recap_viewed',
    'reminder_scheduled', 'reminder_opened', 'ai_limit_hit', 'guest_scan_used', 'signup_done',
    'underfueled_nudge_shown', 'account_deleted',
    'pace_card_shown', 'pace_card_dismissed', 'pace_set', 'pace_changed', 'target_weight_set',
    'target_weight_rejected', 'target_reached', 'checkin_shown', 'checkin_log_tapped',
    'checkin_dismissed', 'coach_line_shown', 'reminder_slot_detected',
    'activity_level_set', 'workout_logged', 'workout_deleted', 'burn_share_changed',
    'meal_ideas_opened', 'meal_ideas_dealt', 'meal_idea_logged',
    'progress_viewed',
    'day_orb_opened', 'home_style_set', 'theme_set', 'level_up',
    'quest_done', 'quests_all_done', 'badge_earned',
    'progress_shared', 'week_challenge_done',
    'personal_set', 'health_viewed', 'health_detail_opened', 'water_logged',
    'shopping_added', 'shopping_done',
    'day_recap_viewed', 'workout_ideas_made', 'workout_idea_done',
    'plan_filled', 'plan_shopped',
    'day_checkin_done', 'day_mission_done',
    'health_connected', 'health_steps_done',
    'wrapped_viewed', 'wrapped_shared',
    'season_viewed', 'season_tier_reached',
    'calorie_view_set',
    'crew_viewed', 'crew_created', 'crew_joined', 'crew_left', 'crew_cheer_sent', 'crew_invite_shared',
    'grocery_store_set', 'cart_run_started', 'cart_run_done',
    'coach_opened', 'coach_asked', 'coach_action_tapped',
    'coach_move_used', 'coach_vibe_set', 'coach_quiz_done',
    'voice_started', 'voice_parsed', 'voice_logged',
    'coach_nudge_scheduled', 'coach_nudges_set', 'coach_stop_opened', 'coach_stop_logged',
    'eating_out_opened', 'eating_out_read', 'eating_out_logged',
    'recipe_link_opened', 'recipe_link_read', 'recipe_link_saved', 'recipe_link_cooked',
    'coach_memory_saved', 'coach_memory_forgotten', 'coach_memory_set', 'coach_memory_opened',
    'coach_notes_viewed', 'coach_experiment_started', 'coach_experiment_done',
    'garden_opened', 'garden_stage',
    'feel_checked', 'lab_opened', 'lab_started', 'lab_result',
    'numbers_off_set', 'fullness_checked', 'care_shown', 'care_action', 'support_opened', 'support_contact',
    'plus_viewed', 'plus_declined', 'plus_started', 'plus_price_claimed', 'plus_restored',
    'plus_paid', 'plus_cancelled', 'plus_expired',
    'first_week_started', 'first_week_unlocked', 'first_week_done', 'first_week_skipped',
    'report_opened', 'report_made', 'report_shared', 'report_printed', 'report_visit_set',
    'shortcut_used', 'siri_settings_opened',
    'language_set',
    'comeback_welcomed', 'comeback_done', 'comeback_notes_set',
    'freeze_earned', 'freeze_saved_shown', 'freezes_opened'
  ));

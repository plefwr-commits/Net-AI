-- Net AI, Stage 38: events for Recipe from a link (where it was opened from, which
-- site a link was from and how its recipe was found, and when one is saved or
-- cooked). Never the link, the caption or the recipe itself.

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
    'recipe_link_opened', 'recipe_link_read', 'recipe_link_saved', 'recipe_link_cooked'
  ));

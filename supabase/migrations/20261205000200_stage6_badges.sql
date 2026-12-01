-- Net AI, Stage 6: badges and two looks unlocked by level. Badges are worked out
-- on the phone from Home's data; the event records each new tier.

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
    'quest_done', 'quests_all_done', 'badge_earned'
  ));

alter table public.profiles drop constraint profiles_theme_check;
alter table public.profiles
  add constraint profiles_theme_check check (theme in ('lime', 'glacier', 'ocean', 'citrus', 'aurora', 'electric'));

-- Net AI, Stage 3: activity level, and the events for activity and workouts.

-- ---------------------------------------------------------------- profiles
-- Daily life, not counting logged workouts. 'light' (Some walking) is the
-- Stage 1 factor of 1.4, so existing profiles keep their numbers.
alter table public.profiles
  add column activity_level text not null default 'light'
    check (activity_level in ('sitting', 'light', 'active', 'very_active'));

-- ---------------------------------------------------------------- events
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
    'activity_level_set', 'workout_logged', 'workout_deleted', 'burn_share_changed'
  ));

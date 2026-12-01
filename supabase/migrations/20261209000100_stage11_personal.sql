-- Net AI, Stage 11: make it yours. A first name for greetings (never sent to the
-- AI), what matters most, and an eating style (a diet and foods to avoid) that
-- recipes and AI suggestions follow. All optional; existing profiles keep working.

alter table public.profiles
  add column display_name text check (display_name is null or (char_length(display_name) between 1 and 40)),
  add column focus text check (focus is null or focus in ('energy', 'strength', 'health', 'confidence', 'performance')),
  add column diet text not null default 'any' check (diet in ('any', 'pescatarian', 'vegetarian', 'vegan')),
  add column avoid text[] not null default '{}'
    check (avoid <@ array['dairy', 'gluten', 'nuts', 'eggs', 'fish', 'shellfish', 'soy']::text[]);

-- Events for Make it yours and the Health hub.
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
    'personal_set', 'health_viewed', 'health_detail_opened', 'water_logged'
  ));

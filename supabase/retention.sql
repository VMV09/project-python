-- Schedule daily with Supabase Scheduled Jobs, or run periodically in the
-- private SQL editor. Visit history and resume state expire after 90 days.
delete from public.learning_activity
where visited_on < current_date - 90;

update public.profiles
set last_visited_concept_id = null,
    last_visited_at = null
where last_visited_at < now() - interval '90 days';

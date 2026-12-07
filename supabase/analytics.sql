-- Run in the private Supabase SQL editor. Do not expose these queries as a
-- browser API. All results are aggregate counts; identities stay private.

-- Adoption: total and new accounts in the past 30 days.
select
  count(*) as total_registered_users,
  count(*) filter (where created_at >= now() - interval '30 days')
    as registrations_30d
from public.profiles;

-- Learners with at least one concept visit in the past 30 days.
select count(distinct user_id) as active_registered_learners_30d
from public.learning_activity
where visited_on >= current_date - 29;

-- Completed concepts, overall and in the past 30 days.
select
  count(*) as total_completions,
  count(*) filter (where completed_at >= now() - interval '30 days')
    as completions_30d
from public.concept_progress;

-- Most visited concepts, measured as distinct learner-days, in the last 30 days.
select concept_id, count(*) as learner_days
from public.learning_activity
where visited_on >= current_date - 29
group by concept_id
order by learner_days desc, concept_id
limit 20;

-- Completion rate per concept among all registered accounts.
select
  cp.concept_id,
  count(*) as learners_completed,
  round(100.0 * count(*) / nullif((select count(*) from public.profiles), 0), 1)
    as completion_rate_percent
from public.concept_progress cp
group by cp.concept_id
order by learners_completed desc, cp.concept_id;

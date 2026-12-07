# Deployment readiness

Expected GitHub Pages URL: `https://vmv09.github.io/project-python/`.
The Astro site origin is `https://vmv09.github.io` and its base path is
`/project-python/`. These values, the Supabase project API URL, and the public
publishable key are configured as GitHub repository Actions variables. The
deployment workflow validates them before building. No local `.env` file is
committed.

## Verified locally

- A production build without fixtures generated six static pages. The owner's
  conceptbase documents remain drafts, so no lesson route is published yet.
- The GitHub Pages base-path browser suite passed eight tests, including
  navigation, authentication links, browser Python and Pyodide asset loading.
- The actual production configuration served its home, signup and sign-in pages
  under `/project-python/` with no failed local assets. Signup was enabled.
- The live public API finds all four user tables and denies anonymous reads on
  each with HTTP 401 / PostgreSQL `42501`.
- GitHub Pages reports `build_type: workflow` and the expected project URL.
- The migration was reviewed: all four user tables enable Row Level Security;
  policies and grants scope access to the signed-in user. The visit and deletion
  functions derive identity from `auth.uid()` and use a fixed search path.

## Required before merging

1. In the Supabase project's SQL Editor, run the RLS verification query in
   [setup](setup.md), and confirm the policies and functions from
   [`202612070001_learning_progress.sql`](../supabase/migrations/202612070001_learning_progress.sql)
   are present. All four tables now respond to anonymous requests with access
   denied, so do not rerun the non-idempotent migration without first checking
   migration history. Test cross-account access with two users. Keep
   `project_python_private` out of the Data API exposed schemas.
2. In Supabase **Authentication → URL Configuration**, set **Site URL** to
   `https://vmv09.github.io/project-python/` and allow these exact redirects:
   `https://vmv09.github.io/project-python/sign-in/` and
   `https://vmv09.github.io/project-python/reset-password/`. Keep the matching
   `http://localhost:4321/` sign-in and reset URLs for local development. Keep
   Email signup and Confirm Email enabled.
3. GitHub Pages already uses **GitHub Actions** as its source. Review branch
   protection and required checks before merging. The workflows deploy only a
   validated push to `main`.
4. Schedule [`retention.sql`](../supabase/retention.sql) to run daily in a private
   database job. Otherwise the documented 90-day activity cleanup will not run.

## Known limits

- Live email confirmation, password recovery, account deletion and two-user RLS
  isolation have not been tested. Anonymous reads are denied on all four tables.
- Signed-in users can submit syntactically valid, unpublished concept IDs and
  client-provided completion dates. Aggregate visit and completion metrics can
  therefore be inflated; treat them as directional, not authoritative.
- The reference lesson is a development fixture and is excluded from production.

## Proposed pull request

**Title:** Build and prepare project.python learning platform

**Summary:** Add the reference-matched Astro interface, repository-driven
curriculum, Supabase Auth and RLS migration, local Python editor and worker,
responsive themes, search, CI and Pages deployment. Existing educational Python
implementations were left untouched. Production content remains empty until the
owner publishes a concept.

**Validation:** Frontend lint, types, unit tests, content validation, Python
syntax and README links pass. The Pages base-path browser suite passed eight
tests; the production build and authentication UI asset smoke check passed.

**Launch tasks:** Verify the live Supabase migration and RLS, configure Auth URLs,
set Pages to GitHub Actions, schedule retention, then merge after review.

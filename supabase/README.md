# Supabase setup

The website is public without Supabase. An account adds cross-device progress and
bookmarks; Python code and terminal output are never sent to Supabase.

1. Create a Supabase project and apply the files in `migrations/` in timestamp
   order with the Supabase CLI or SQL editor.
2. Enable email and password authentication and email verification in Supabase
   Auth. Configure an SMTP provider for production email delivery.
3. Set the Auth **Site URL** to the deployed website. Add the deployed
   `sign-in/` and `reset-password/` URLs (including the GitHub Pages base path)
   to **Redirect URLs**. For example, with a `/project-python/` base path, add
   `https://<owner>.github.io/project-python/sign-in/` and
   `https://<owner>.github.io/project-python/reset-password/`. Add the
   corresponding localhost URLs for development. This static browser app uses
   Supabase's implicit email flow, so it needs no server callback endpoint.
4. Set `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the website
   build environment. Use only the public publishable key. Never put a service
   role key in frontend variables or GitHub Pages artifacts.
5. Leave `project_python_private` out of the Data API **Exposed schemas** list.
   The public RPC wrappers call self-scoped, privileged implementations there.
6. Run `retention.sql` daily using Supabase Scheduled Jobs, or periodically in
   the private SQL editor. The job removes visit history and resume state older
   than 90 days.

`profiles`, `concept_progress`, `bookmarks`, and `learning_activity` have Row
Level Security. Browser clients may read only their own rows. They may change
their display name, completions, and bookmarks. Concept visits go through a
dedicated function that records one learner-day per concept. A signed-in user
can call `delete_my_account()` from the Profile page to delete their Auth
identity and all project-owned data via foreign-key cascades. A Supabase
administrator can also delete an account in the Auth dashboard.

Use `analytics.sql` only in the private Supabase SQL editor. It provides
aggregate adoption and completion queries, with no public analytics API. The
stored data is: account name and email, Auth account timestamps, completion and
bookmark timestamps, one visit record per learner, concept, and day, and the
last visited concept. No IP address, fingerprint, Python code, editor input,
or terminal output is stored by this application. Supabase Auth may retain its
own operational records according to the project's Supabase settings.

Before launch, test with two separate accounts: each account should see only
its own profile, completions, bookmarks, and activity; anonymous requests
should see no rows. Confirm email verification, password recovery, progress
sync, and account deletion against the configured project.

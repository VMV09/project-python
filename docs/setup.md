# Setup and deployment

## Local development

Use Node.js 24 and npm. Python 3.12 is used by CI for repository checks. From the
repository root:

```sh
cd website
npm ci
cp .env.example .env
npm run dev
```

The site works publicly without Supabase configuration. To enable account features,
create a Supabase project and replace the two placeholder values in `website/.env`:

- `PUBLIC_SUPABASE_URL`: project URL.
- `PUBLIC_SUPABASE_PUBLISHABLE_KEY`: public browser key.

The project URL is the `https://<project-ref>.supabase.co` API origin shown in
Supabase Project Settings → API, not the `supabase.com/dashboard/project/...`
dashboard address. Keep the local `.env` file untracked.

Only publishable values may use the `PUBLIC_` prefix. Never put a service-role key,
database password or other secret in the website environment. Use `PUBLIC_BASE_PATH=/`
and `PUBLIC_SITE_URL=http://localhost:4321` during local development.

Useful checks from `website/` are `npm run validate:content`, `npm run lint`,
`npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e`. Install a
Playwright Chromium browser before the last command with
`npx playwright install chromium`. From the repository root, run
`python scripts/check_python_syntax.py` and `python scripts/check_readme_links.py`.
CI also runs Ruff and existing Python tests. Ruff checks infrastructure Python plus
the implementations referenced by published concepts; draft programs remain under
the author's control. Formatting checks only inspect files and never rewrite them.

## Supabase

1. Create a Supabase project and enable email/password Auth with email confirmation.
2. Open the project's **SQL Editor → New query**, paste the complete contents of
   `supabase/migrations/202612070001_learning_progress.sql`, and select **Run**.
   Apply later migration files in filename order. A public browser key cannot
   apply migrations.
3. Configure the Auth Site URL to the exact production site URL. For the default
   GitHub Pages project site, add
   `https://<owner>.github.io/<repository-name>/sign-in/` for email confirmation and
   `https://<owner>.github.io/<repository-name>/reset-password/` for recovery to
   the redirect allowlist. Add `http://localhost:4321/sign-in/` and
   `http://localhost:4321/reset-password/` for local development.
4. Verify signup, email confirmation, password recovery, progress, bookmarks, sync
   and deletion against the project before launch.
5. Schedule the 90-day `learning_activity` cleanup query in
   `supabase/retention.sql` as a private daily Supabase job, or run it manually.

For the default `VMV09/project-python` GitHub Pages address, the exact Auth
**Redirect URLs** are:

```text
http://localhost:4321/sign-in/
http://localhost:4321/reset-password/
https://vmv09.github.io/project-python/sign-in/
https://vmv09.github.io/project-python/reset-password/
```

Set the Auth **Site URL** to `http://localhost:4321/` while testing locally,
then to `https://vmv09.github.io/project-python/` when that site is deployed.
The app supplies the precise confirmation and recovery redirects above. In
**Authentication → Sign In / Providers → Email**, enable email signups and
**Confirm Email**. Keep `project_python_private` out of **Data API → Exposed
schemas**.

After running the migration, the SQL Editor can confirm all four tables have
Row Level Security enabled:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'concept_progress', 'bookmarks', 'learning_activity')
order by tablename;
```

Each row must show `rowsecurity = true`. Then test with two separate accounts:
each should see only its own rows, while an anonymous request sees none.

The migration creates user-owned profiles, completions, bookmarks and coarse visit
activity with Row Level Security. Anonymous progress stays in browser storage until
the user explicitly syncs it. See [privacy](privacy.md) for the data inventory.

## GitHub Pages

1. Push the reviewed feature branch and merge through a pull request after CI passes.
   Protect `main` with required `Python and repository content` and `Website and
   browser tests` checks and require a human reviewer if desired.
2. In repository Settings → Pages, select **GitHub Actions** as the build and
   deployment source.
3. Set repository Actions variables `PUBLIC_SUPABASE_URL` and
   `PUBLIC_SUPABASE_PUBLISHABLE_KEY` if account features are enabled. These values
   are public by design. Do not configure a service-role key in Actions.
4. The workflows default `PUBLIC_BASE_PATH` to `/<repository-name>/` and
   `PUBLIC_SITE_URL` to the origin `https://<owner>.github.io`. Astro combines
   this origin with the base path. Set both as repository Actions variables when
   using a user site or custom domain (usually `/` for the base path). The base
   path must start and end with `/`; `PUBLIC_SITE_URL` must contain only the origin.
5. Confirm that the exact `/sign-in/` and `/reset-password/` URLs under the
   deployed base path are in the Supabase Auth redirect allowlist. Set the Supabase
   Auth Site URL to the deployed site.
6. Merge to `main`. CI runs first; its deployment job calls the separate Pages
   workflow only after all checks pass. Feature branches and pull requests do not
   deploy to production.

No repository permissions are changed by the workflows themselves. A repository
owner must complete Pages, branch protection and Supabase configuration. Local Git
metadata has been initialized on `feature/learning-platform` with the supplied
`origin` remote; no branch has been pushed yet.

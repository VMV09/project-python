# Privacy and learner data

Project Python's lessons, search and browser Python are public. An account is needed
only for progress shared across devices. The site has no third-party behavioral
analytics, browser fingerprinting or server-side Python execution.

| Data | Where it is held | Purpose |
| --- | --- | --- |
| Name and email | Supabase Auth and private profile | Sign-in and display name |
| Password | Supabase Auth | Account authentication; the site does not store it |
| Completion and bookmark IDs with timestamps | Supabase PostgreSQL | Synced progress |
| Last visited concept and timestamp | Supabase PostgreSQL | Resume learning |
| Signed-in concept visit day and last visit time | Supabase PostgreSQL | Minimal adoption aggregates |
| Anonymous progress, theme and editor state | This browser | Local continuity |
| Learner Python code and output | Browser and isolated worker | Running code locally |

The app never uploads learner Python code, terminal output or keystrokes for
analytics. Progress sync occurs only when the user requests it. Row Level Security
restricts profile, completion, bookmark and visit records to their owner. Maintainer
metrics are aggregate SQL queries run privately in Supabase, without publishing
identities, emails or individual learning histories.

The `learning_activity` table stores at most one row per learner, concept and day.
The maintainer must schedule or run the 90-day deletion query in
`supabase/retention.sql`; migration alone does not schedule it. Completed concepts
and bookmarks remain until the account is deleted. Deleting an account removes the
Supabase Auth identity and cascades the application's associated rows. A learner can
remove anonymous data by clearing this site's browser storage. Supabase platform
logs and backups follow the project owner's Supabase configuration and retention.

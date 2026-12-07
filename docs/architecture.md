# Architecture

Project Python is a static Astro application. The repository supplies lesson text and
reviewed Python programs; Supabase stores optional account state. Browser Python runs
in a dedicated Web Worker. There is no application server that executes learner code.

## Source and build flow

```text
conceptbase/*.md + codebase/**/*.py
              │
              ▼
     build-time content validation
              │
              ├── published routes and curriculum navigation
              ├── search data and previous/next links
              └── Concept, Challenge, and Codebase views
                          │
                          ▼
                   static Astro output
                          │
                          ▼
                    GitHub Pages
```

The concept Markdown and Python files are the only educational sources. The website
does not maintain a second copy of lesson material. Publication status controls what
enters the production navigation and search index. A draft without complete metadata
remains in the repository and is not presented as a finished lesson. See
[content authoring](content-authoring.md) for the schema and challenge markers.

Astro renders public pages and Markdown at build time. React islands handle the
parts that need state: navigation, search, theme, account controls, progress and code
execution. The site can be read and used without a Supabase project or an account.

## Trust boundaries

| Boundary | Data allowed across it |
| --- | --- |
| Repository → static build | Published Markdown, associated reviewed Python, metadata |
| Browser → Pyodide worker | Learner code, run settings and worker result messages |
| Browser → Supabase | Auth requests and account progress after sign-in |
| Browser local storage | Theme, anonymous progress and local editor state |

The worker receives no Supabase client, token, secret or account record. It can be
terminated and recreated to stop a run or enforce the execution timeout. Output is
bounded before it reaches the interface. Browser Python has limited operating system,
networking, multiprocessing and package support. See
[browser Python limitations](browser-python.md) for details.

Only the Supabase URL and publishable key are included in browser code. Row Level
Security confines user-owned records to the signed-in user. The schema is in
[`supabase/migrations`](../supabase/migrations); aggregate maintainer queries are in
[`supabase/analytics.sql`](../supabase/analytics.sql) and belong in the private
Supabase SQL editor, never a public API.

## Deployment and checks

CI checks Python syntax, Ruff lint and formatting, existing Python tests, README
links, content metadata and associations, frontend lint and types, unit tests,
browser tests and the static build. A separate reusable workflow deploys to GitHub
Pages only after those checks succeed on a push to `main`. Pull requests never
receive deployment permissions. The repository owner reviews Python programs and
concept prose; no automated reviewer approves or merges them.

Ruff checks all infrastructure Python and only the author-owned implementations
referenced by published concepts. Draft programs remain untouched and do not block
deployment, while syntax checking still covers every Python file.

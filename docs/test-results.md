# Verification results

These checks were run locally on 7 December 2026. The reference concept used in browser tests is an explicitly marked development fixture; it is excluded from the production build.

| Check | Result |
| --- | --- |
| Python syntax and README links | Passed: four Python files and ten local README links |
| Frontend content validation, lint and type checks | Passed: zero published concepts; two owner drafts correctly excluded; zero type errors, warnings or hints |
| Frontend unit tests | Passed: five tests |
| Browser tests using the reference fixture | Passed: seven tests for navigation, search, tabs, Markdown, theme, local progress, browser Python, infinite loop timeout, mobile layout, sidebar, account form validation and internal links; two conditional tests skipped. The local run used installed Chrome because the Playwright Chromium cache was outdated. CI installs its own matching Chromium. |
| GitHub Pages base path smoke test | Passed: route and asset URLs, authentication links, Pyodide runtime and Python execution under `/project-python/` |
| Static production build | Passed: six pages built; reference fixture route excluded |
| Dependency audit | `npm audit` reported zero vulnerabilities after locked overrides |

Visual review compared the fixture screenshots with the supplied reference image at a 1080 pixel desktop width and checked the light theme and a 390 pixel mobile layout. The evidence is in [`website/screenshots/`](../website/screenshots/).

## Checks requiring live services

- The Supabase project is configured for the local preview and all four user tables deny anonymous API reads. Signup, email confirmation, recovery, synced progress, two-user Row Level Security isolation, analytics and account deletion have not been verified end to end with live accounts.
- GitHub Actions and Pages deployment need the remote repository to receive the feature branch, a reviewed merge to `main`, and the repository settings described in [setup](setup.md).
- The owner's conceptbase documents currently lack publication metadata and complete challenges. The production curriculum intentionally remains empty until the owner publishes a concept and links a reviewed Python implementation.

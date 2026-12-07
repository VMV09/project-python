# project.python

### Beyond Syntax. Towards Mastery.

An open-source, concept-driven initiative to master Python, computational thinking and software engineering through independent implementation and experimentation. The [learning platform](website/) is built around the owner's explanations and independently written Python programs.

## Repository

- `conceptbase/` — Understanding the concepts.
- `codebase/` — Implementing the concepts.
- `website/` — Astro learning interface, browser Python runner and account features.
- `supabase/migrations/` — Database schema and security policies.
- `docs/` — Setup, content authoring and privacy notes.

## Knowledge Index

| No. | Concept | Conceptbase | Codebase |
|---|---|---|---|
| 01 | Python's Object Model (draft) | [Theory](conceptbase/01_objectModel.md) | [Implementation](codebase/01_Object_Identity.py) |
| 03 | Mutation vs Reassignment (draft) | [Theory](conceptbase/03_MutationVsReassignment.md) | Pending |

These drafts are deliberately excluded from the public curriculum until the owner adds publication metadata, a challenge and the associated implementation. See [content authoring](docs/content-authoring.md).

## Local website setup

Requires Node.js 24 or newer. Copy `website/.env.example` to `website/.env`, set public Supabase values if you want account sync, then run:

```sh
cd website
npm ci
npm run dev
```

The public curriculum and browser Python editor work without Supabase. For deployment and environment settings, see [setup](docs/setup.md). For data handling, see [privacy](docs/privacy.md).

See [verification results](docs/test-results.md) and the [interface screenshots](website/screenshots/desktop-top.png).
For the production rollout, see [deployment readiness](docs/deployment-readiness.md).

## Methodology

Learn → Implement → Experiment → Review → Document → Publish

## Philosophy

Understand before implementing. Question before accepting. Measure before optimising.

This repository evolves incrementally alongside the learning journey.

## License

MIT. See [LICENSE](LICENSE).

# Content authoring

The curriculum grows through files in `conceptbase/` and `codebase/`. Add or revise
those files in your own pull request. No frontend component or route list needs a
manual edit when a new published concept is added.

## Frontmatter

Published Markdown documents use YAML frontmatter with these fields:

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | Yes | Stable lowercase ID using letters and digits separated by single `-` characters |
| `title` | Yes | Concept title |
| `category` | Yes | One curriculum category listed below |
| `description` | Yes | Short navigation and search summary |
| `difficulty` | Yes | `beginner`, `intermediate` or `advanced` |
| `status` | Yes | `draft` or `published` |
| `implementation` | Yes for published | Path to the associated `.py` file, relative to repository root |
| `prerequisites` | No | Array of stable concept IDs |

The allowed categories, in navigation order, are:

1. Foundations
2. Advanced Python
3. Language Internals
4. Software Engineering
5. Algorithms and Computational Mathematics
6. Systems Engineering
7. AI and Scientific Computing
8. Language Engineering

Within a category, concepts sort by ID. Keep an ID unchanged after publication so
saved progress and incoming links remain valid. Every published concept must point
to an existing Python file and include a challenge section. Draft files are excluded
from public routes and search. Existing notes without frontmatter remain drafts and
are preserved as written.

## Challenge and optional experiment

Keep the programming problem in the same Markdown file as its concept explanation:

```md
<!-- challenge:start -->
## Challenge

Write your problem statement, requirements, expected behavior and optional hints.
<!-- challenge:end -->
```

The bounded challenge content appears in the Challenge tab and is withheld from the
Concept tab. It should describe the task without including its solution. An optional
experiment starter can be placed inside `<!-- experiment:start -->` and
`<!-- experiment:end -->` markers as a Python fenced code block. The editor uses this
starter; it is not the reviewed implementation shown in the Codebase tab.

Run `npm run validate:content` from `website/` before publishing. It checks metadata,
stable IDs, associations and required sections. The author-owned Python file remains
independent and is never rewritten by the site build.

## Markdown features and links

Standard Markdown headings receive stable `#heading` links. Tables, math written as
`$inline$` or `$$display$$`, Python code fences, and inline SVG are rendered at build
time. GitHub-style callouts such as `> [!NOTE]` and `> [!WARNING]` are supported.
Other HTML is sanitized before publication.

Keep images (including `.svg`) beside the Markdown document or elsewhere in
`conceptbase/`, and link them relatively: `![Diagram](./diagram.svg)`. The build
copies these images into the static site under its GitHub Pages base path. Links to
other published `.md` documents become concept routes; links to Python files and
other repository files open their GitHub source. The content validator rejects
missing assets, unresolved lesson links and missing same-page heading anchors.
Restart the local dev server after adding a new image so it is copied to `public/`.

To add an interactive, script-free visualization, use a `visualization` fenced block
with JSON. The stepper displays author-supplied states and has accessible previous
and next controls:

````md
```visualization
{"title":"Trace title","steps":[{"label":"Initial","description":"Describe the starting state","state":"state text"},{"label":"Next","description":"Describe the next state","state":"state text"}]}
```
````

This format never executes scripts from a lesson. Put the reasoning and example
states in the concept document; the website supplies only the reusable controls.

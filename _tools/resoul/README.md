# ReSoul pages (`/resoul/`)

Working site for the Horizon Europe proposal on topic
HORIZON-CL6-2027-01-CIRCBIO-05. It lives inside the TOS13 Jekyll site and is
published at `https://space13.to/resoul/`. It is static: no backend.

## Pages

| Page | Purpose |
|---|---|
| `/resoul/` Call summary | Shared baseline: the call facts, read before a session |
| `/resoul/roadmap/` | Board: what has to happen, and by when, to submit |
| `/resoul/requirements/` | Board: who covers each of the four call requirements |
| `/resoul/workpackages/` | Board: which work packages, and what each one does |
| `/resoul/partners/` | Board: who is needed per stakeholder category |
| `/resoul/contact/` | Contact details |

## Where things are

| What | File |
|---|---|
| Call facts (summary page) | `_data/resoul/call.yml` |
| Roadmap months and lanes | `_data/resoul/roadmap.yml` |
| The four scope items (board rows) | `_data/resoul/requirements.yml` |
| Stakeholder categories (board columns) | `_data/resoul/partners.yml` |
| Contact details | `_data/resoul/contact.yml` |
| Session question and outcome of a board | front matter of `resoul/<board>.html` |
| Fixed notes and per-browser starting content | `_data/resoul/boards/*.json` |
| Layouts | `_layouts/resoul.html`, `_layouts/resoul-editor.html` |
| Styles, editor, pan and zoom | `assets/css/resoul.css`, `assets/js/resoul-editor.js`, `assets/js/resoul-board.js` |
| Boards backend | `_tools/resoul-boards/` |

## Boards

The boards are edited in the browser: "+ Note" in a cell, type, drag a note by
its top bar, the dot changes its colour, × deletes it.

Board content is **not** stored in this repository. It is stored by the boards
backend in a Google Sheet, which also logs every change. Set-up and details:
`_tools/resoul-boards/README.md`. Without that backend the boards keep their
content in each visitor's browser only.

Do not change values in `call.yml` without re-checking the EU Funding &
Tenders Portal.

## Preview

```bash
bundle install
```

```bash
bundle exec jekyll serve
```

Then open `http://localhost:4000/resoul/`.

## Deploy

The site deploys through GitHub Pages: the workflow in
`.github/workflows/jekyll.yml` builds and publishes on every push to `main`.
Merging a pull request into `main` is therefore the deployment. No DNS change
is needed, because `/resoul/` is a path on the existing `space13.to` domain.

The pages carry `noindex` and are not linked from the TOS13 home page.

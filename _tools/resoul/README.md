# ReSoul pages (`/resoul/`)

Working site for the Horizon Europe proposal on topic
HORIZON-CL6-2027-01-CIRCBIO-05. It lives inside the TOS13 Jekyll site and is
published at `https://space13.to/resoul/`. It is static: no backend.

## Where things are

| What | File |
|---|---|
| Call facts (summary page) | `_data/resoul/call.yml` |
| Roadmap board: months, lanes, notes | `_data/resoul/roadmap.yml` |
| Four scope items and who covers them | `_data/resoul/requirements.yml` |
| Work package board (published state) | `_data/resoul/workpackages.json` |
| Stakeholder categories and partners | `_data/resoul/partners.yml` |
| Contact details | `_data/resoul/contact.yml` |
| Pages | `resoul/*.html` |
| Header, navigation, footer | `_layouts/resoul.html` |
| Styles / board pan and zoom | `assets/css/resoul.css`, `assets/js/resoul-board.js` |

## Editing content

Edit the YAML files; the pages rebuild from them. Each file starts with a
comment that shows the format.

- **Add a partner:** add it under its category in `partners.yml`. The category
  then shows as "Filled" on the Partners page.
- **Fill a cell of the requirements map:** add a `scope` / `category` /
  `partner` entry to `coverage` in `requirements.yml`.
- **Add a roadmap note:** add an item to `roadmap.yml` with its `lane` and
  `month`. Use `kind: fixed` only for confirmed dates, `kind: todo` otherwise.
- **Contact:** fill the empty values in `contact.yml`.

Anything not yet confirmed is shown with a TODO or Open marker. Do not change
values in `call.yml` without re-checking the EU Funding & Tenders Portal.

## Work package board (co-design)

`/resoul/workpackages/` is editable in the browser: add work packages as
columns, add notes, drag notes between cells. Edits are stored in that
browser only (localStorage); there is no shared live editing.

To publish the result of a session for everyone:

1. On the board, press **Export**. It downloads `workpackages.json`.
2. Replace `_data/resoul/workpackages.json` with that file and merge to `main`.

**Import** loads an exported file into another browser. **Reset** discards
local edits and returns to the published board.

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

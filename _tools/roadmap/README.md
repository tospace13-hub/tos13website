# Strategy roadmap data (`/strategies/`)

The strategy map reads two files:

| File | Written by | What it holds |
|---|---|---|
| `assets/data/strategies.json` | by hand, rarely | The 50 Loopholes cards (CC BY 4.0), their map position, family and nearest neighbours. Each card has a stable `id` (e.g. `digital-product-passports`). |
| `assets/data/roadmap.json` | Cloé, `cloe roadmap export` | For each card `id`, the Dutch organisations already doing that strategy. |

## The AI slot: `roadmap.json`

Cloé (WP1 Encode) proposes entries from the TELL company data, the research library and
public sources. The TOS13 team approves or rejects each one in Cloé. **Only approved
entries are exported here**, through a pull request a person merges. Nothing on the site
is written by an AI without that review (see `/ai/`).

```json
{
  "schema": 1,
  "updated": "2026-12-15",
  "note": "…",
  "strategies": {
    "digital-product-passports": [
      {
        "name": "Example Weverij B.V.",
        "kind": "company",
        "region": "Twente",
        "what": "Publishes a product passport for its woven fabrics.",
        "evidence": [{ "url": "https://example.nl/dpp", "title": "Company website, DPP page" }],
        "tell_id": "12345",
        "source": "web",
        "approved_by": "Chloe",
        "approved_at": "2026-12-15"
      }
    ]
  }
}
```

Rules the page and the export both enforce:

- `kind` is one of `company`, `school`, `research`, `government`, `ngo`, `network`.
- `what` is one plain sentence a reader can check against the evidence. No marketing, no judgement.
- Every entry has at least one `https://` evidence link to a public page. Links that are not `https://` are not shown.
- Everything is rendered as text, never as HTML.
- Never: people's names, contact details, or anything from Cloé's `sensitive` or internal profile facts.
- Unknown card `id`s are ignored; an empty list shows "Not mapped yet".

To correct or remove an entry, reject it in Cloé and re-export, or edit this file in a pull request.

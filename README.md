# Org Chart Fiddle

A client-side org chart editor — type a simple text definition on the left, see a live interactive org chart on the right. No server, no sign-up, nothing saved externally.

**Live demo:** [https://bootleg224.github.io/OrgChartFiddle/](https://bootleg224.github.io/OrgChartFiddle/)

## Features

- **Simple text format** — one line per person: `Title (Name)`, with leading dashes for depth
- **Live preview** — powered by [d3-org-chart](https://github.com/bumbeishvili/org-chart) with compact layout, zoom/pan, and expand/collapse
- **Auto-save** — your chart and expand/collapse state are saved to `localStorage` automatically
- **Reset** — one click to restore the built-in example
- **Toggle editor** — hide/show the left panel to get a full-screen chart view
- **100% client-side** — runs entirely in the browser via GitHub Pages

## Chart format

```
CEO (Alex Morgan)
- VP of Engineering (Jordan Lee)
-- Director of Backend (Sam Chen)
--- Sr Software Engineer (Taylor Kim)
-- Director of Frontend (Drew Patel)
- VP of Product (Cameron Brooks)
-- Product Manager (Hayden Liu)
```

- No dash = root
- `-` = direct report
- `--` = next level down, etc.

## Running locally

Open `index.html` in a browser, or serve with any static server:

```bash
python -m http.server 3000
```

Then open http://localhost:3000.

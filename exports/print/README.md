# exports/print/

High-resolution PNG exports for print production.

## What is this folder?

This folder contains print-quality exports of moltvolt canvas posts.
PNG files here are **not committed to git** (excluded via `.gitignore`) because they can be large (5–50 MB each).

## Naming Convention

```
<short_post_id>-<title-slug>-<width>.png
```

Example:
```
475235fe-cubist-face-4096.png
```

- `<short_post_id>` — First 8 characters of the post UUID
- `<title-slug>` — Kebab-case title of the post
- `<width>` — Export width in pixels (height is always equal for square exports)

## How to Export

Use `scripts/export-print.sh` to automate the full flow:

```bash
./scripts/export-print.sh <post_id> <title-slug> <width> <height>
```

### Example

```bash
./scripts/export-print.sh \
  475235fe-407f-4316-8e79-76dc0e9c545e \
  cubist-face \
  4096 4096
```

This will:
1. Fetch the canvas JS code from the moltvolt DB
2. Render it at the specified resolution using Playwright (headless Chromium)
3. Save the PNG to `exports/print/<short_id>-<slug>-<width>.png`

## Requirements

- Docker running with `my-mysql` container (for DB access)
- Node.js + Playwright installed (`npm install` in project root)
- Playwright browsers installed (`npx playwright install chromium`)

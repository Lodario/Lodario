# Coach light neutral theme

This workspace is based on main 17125e3 with the 16 current analytics/loading fixes preserved. Coach routes use a scoped neutral inversion, including portalled menus/tooltips, and restore original theme defaults on leaving coach routes. Layout, spacing and app behaviour stay unchanged.

## Current appearance

- Canvas: #cfcfcd, slightly darker than the opaque #dbdbda cards and #e4e4e3 sidebar.
- Selection/focus accents: orange #f28a32 and #ee812b, including their RGB tints.
- Coloured text: deeper shades of each existing colour family, including avatar initials, metric values, statuses, chart legends and tooltip values. The palette is chosen for at least 5.2:1 contrast against the canvas; individual tinted surfaces can vary this.
- Charts retain the original metric strokes/bars. Calendar event colours retain their original colours. Black action text on coloured fills and modal scrims retain their functional contrast.

Implementation: app/coach-inversion.css contains the coach-only palette and text rules; lib/coach/theme.ts maps chart text to readable text tokens without changing data series. No whole-page filter or image inversion is used.

## Preserved gradient alternative

C:/Users/socce/.codex/worktrees/coach-gradient-current/My Own Prolaesio remains unchanged. Its app/coach-background.css and docs/design/coach-background.md retain the accepted blue/lavender/peach gradient (#b4c9eb → #d5bde9 → #e9c2a5), original opaque #181817 blocks and dark sidebar. Saved preview: C:/Users/socce/.codex/visualizations/2026/10/13/01a1360a-bc15-7dc2-971e-aa3fcf7c7cee/coach-solid-cards.png.

## Verification

The original inversion passed all 97 app tests, production build, typecheck and lint, with all nine coach routes returning HTTP 200. This readability refinement passed all seven analytics consistency checks, including original chart series/data bindings and startup behaviour. The 17 coloured text tokens each exceed 5.2:1 contrast against the page canvas.

Live preview: http://localhost:3002/coach/players.

The refinement production build, TypeScript check and lint passed. The updated players, analytics and teams routes returned HTTP 200 on port 3002.

Browser verification confirmed the darker canvas, orange selection tokens, deeper green/red player text, darker chart legends, and unchanged chart stroke colours. The players page has no horizontal overflow.

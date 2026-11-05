# Coach dashboard palette only

The layout refinement was undone at the user's request. The dashboard component is restored from the snapshot immediately before that refinement, with only inert class/data hooks for colour styling. The original welcome panel, summary capsules, metric sizes, team grid, activity/alert order, nested empty-state frames, shadows, radii, spacing, and responsive layout are restored. No calculations or interactions were changed.

Retained colours: canvas #f6f7f9, cards #ffffff, subtle surfaces #f8fafc, borders #e2e6ec, primary text #182230, secondary text #526071, and the existing orange selection palette. app/coach-dashboard-light.css contains only colour custom properties and colour declarations. The stylesheet still requires both the light coach marker and dashboard marker; original dark defaults and other routes remain unchanged.

Verification: the restored component exactly matches the pre-refinement snapshot after removing the inert colour hooks.

Production build, lint and TypeScript checks passed. A CSS declaration audit confirmed only colour tokens and colour properties remain.

The latest update applies this palette across all coach pages via app/coach-light-palette.css and deepens the canvas slightly to #f0f2f5. Layout restoration remains intact. See coach-light-palette.md.

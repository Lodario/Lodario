# Consistent coach light palette

The accepted dashboard colours now apply to every coach route through :root:has(.coach-neutral-inversion). Canvas is slightly deeper at #f0f2f5 (previously #f6f7f9); white cards #ffffff, subtle surfaces #f5f7fa, borders #dfe4eb, primary text #182230, secondary text #526071 and the existing orange accents remain.

app/coach-light-palette.css centralizes the palette, including sidebar/menu surfaces, player/guardian sheets, chart neutral labels and native controls. Dashboard-specific selection colour rules remain scoped to their existing colour hooks. Chart axes use the shared muted colour with an original gray fallback outside the light theme. Chart series and semantic status colours retain their existing palette.

No layout, typography, sizes, spacing, borders widths/radii, shadows, responsive rules, calculations or interactions are changed. The palette file contains only colour tokens and colour properties. Player/guardian workspaces and original dark defaults remain unchanged because the coach light marker is required. The previous gradient alternative remains preserved separately.

Validation: production build, lint and TypeScript checks passed; all seven analytics consistency checks passed. The dashboard still matches its preserved layout snapshot after removing inert colour hooks. CSS declaration audit confirmed colour-only overrides.

Browser verification confirmed the same #f0f2f5 canvas, #ffffff card/table surfaces and #182230 primary text on all nine coach routes: dashboard, teams, overview, players, guardians, analytics, calendar, profile and settings. Calendar cards render white with no page overflow. Dashboard padding, metric font size and original four-column team grid remain unchanged. All nine routes returned HTTP 200. Preview remains on port 3002.

## Calendar date highlight

Only the current date number uses the vibrant orange accent in both team and player week calendars. Weekday labels, date headers, calendar columns and view selectors retain their previous neutral styling. The comparison-state background and selector changes have been removed.

Validation: production build, lint and TypeScript checks passed. Browser verification confirmed today's number is rgb(242, 138, 50), the date header has no coloured background, the weekday label remains neutral, and view selectors use their previous styling. Updated preview is running on port 3002.

## Subtle grey contrast

Pale neutral fills are slightly stronger: existing 3%, 4% and 5% neutral backgrounds now render at 5.5%, 6.5% and 7.5% in coach light mode. Subtle surfaces use #f5f7fa and shared borders #dfe4eb. White cards, the page canvas, text, orange date number, layouts and selection behaviour remain unchanged.

## Appearance preference and chart points

Coach Settings begins with a standalone Light/Dark segmented switch, styled like the calendar Day/Week selector. The Settings heading and all other settings follow below. The existing light palette remains the default; Dark restores the original dark tokens by removing the light marker. The shared coach shell owns the preference and saves it locally on this device, so navigation and reloads retain it. The appearance selector is available outside the unfinished-feature gate. Player and guardian workspace themes stay independent.

Shared chart markers retain white fill with a 1px #20252d outline, including active points. Applied to coach team/player analytics and the shared player analytics charts; series colours, data and axes remain unchanged.

Validation: production build, lint, TypeScript and all seven analytics regression checks passed. Live browser found 91 coach graph points using white fill and a 1px #20252d outline. Dark mode uses the original #0d0d0c canvas and survives both reload and navigation to Analytics; switching back to Light restores #f0f2f5. Preview left in Light mode on Settings, port 3002.

The previous appearance dropdown and its visible panel have been removed. The top switch reuses the same persisted theme preference and exposes aria-pressed on both options.

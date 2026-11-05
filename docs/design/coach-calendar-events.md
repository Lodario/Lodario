# Coach calendar event colours and drafts

Coach player/team calendar events resolve colours from the same built-in definitions used in both creation forms. Custom colour overrides take precedence; original event type IDs survive database mapping, recurring occurrence resolution and editor reloads. The all-teams dashboard calendar uses the same colour resolver.

Coach-created drafts stay visible in the relevant coach player calendar. Team drafts were already retained by team aggregation; both calendars now show a 2px dashed inset outline using the current theme foreground plus a Draft label. Player draft details expose Review draft, and both editors expose Publish Draft for the saved item. Existing save/publish database paths and grouping IDs remain in use.

The player app still filters out unpublished coach events. Drafts remain excluded from attendance/history and recommendation calculations. No player-app colour policy or database access rules changed.

Regression checks exercise both editors' save-draft, reload, review and publish handlers using mocked database writes; individual/team visibility, Day/Week rendering in light/dark wrappers, custom IDs, occurrence overrides and player-app draft exclusion are covered. Analytics regression checks and core app contract checks also pass.

Final validation: production build/lint/TypeScript passed, plus 21 calendar, analytics and core-contract regression checks. Browser verification found existing drafts restored in the coach player calendar, green training events, and Review draft opening the Publish Draft editor. Draft outlines resolve to #182230 in Light and #f8f9fa in Dark. The team calendar loads successfully; its draft save/reopen/publish path was verified with mocked database writes. No live events were created, modified or published during verification. Preview is running on port 3002 and left in Light mode on the player calendar.

Player-created sessions use the same event-type colours at 45% fill opacity, plus a small person icon at the top-right. Coach-published fills are solid; coach drafts retain their 2px dashed outline. Labels and icons retain full opacity for readability. Player-created sessions also have a 2px solid frame in the original event colour at full opacity; only the fill is faded. Hourly fragments join into one outer frame. Applied to Day and Week views.

# Combined feature worktree

## Current scope update

Body-area selection is saved but disabled through `TRAINING_BODY_AREAS_ENABLED = false`. Upper body/Core/Lower body controls are hidden, training saves omit the body-area field, and coach queries do not request the missing column. The body-area migration is not required for the current preview. Historical saved values and dormant code are retained.

The acceptance guide follows one continuous workflow through sign-in and signup routes, player onboarding, the player and coach apps, and date-of-birth correction. The body-area update passed 36 focused regression tests and TypeScript validation.

Players with an active team membership skip manual schedule setup. Apply `20261120180000_sync_player_team_calendar.sql` to enable existing published team events to appear for late joiners. The player calendar checks for missing team events on load and after a join. The migration was verified on the isolated local database and has not been applied to the hosted preview backend.

Created from local `main` at `e941eed`, on branch `codex/all-features-integration`. This worktree is for review and testing; no app code or database migration has been deployed to production.

## Included changes

| Source | Included behaviour |
| --- | --- |
| `6c77` / `a78c` | Calendar scroll/event-colour/delete-confirmation fixes, support email update and responsive sleep controls. Imported once through their three commits. |
| `2e34` | Current public landing page, product stories, images and public/app entry split. |
| `a0c2` | New functional signup, code verification, owned resumable drafts, team connection, onboarding, Guardian/DOB handling and request-origin fixes. |
| `coach-neutral-inversion` | Retained latest light/dark coach theme, theme preference, chart points, event-type identity, draft visibility/review/publish and player-event appearance. |
| `fa9a` | Sessions-only analytics on published team activity dates, respecting recurrence, team scope and draft exclusion. |
| `1ace` | Eight activity types, body-area tags, conditioning load factors and labels across player/coach/Guardian/export. |
| `0d97` | Latest Agenda, occurrence-aware event selection/logging, attendance updates and previous-pain controls. |
| `5adb` | Latest player navigation/profile appearance, swipe controls, profile autosave, availability/resources, email preferences and native safe-area styling. |
| Current main's pending edits | Teal sleep-quality indicators and public support address updates. |

The historical `40dc`, `8948`, `email-consent-preview`, and loading/routing/recommendation worktrees were not reapplied: their released changes remain inherited from main. Main's current Home dashboard was moved to `/app`, retaining daily recommendations and the existing readiness/notification logic. Main's newer cross-session/cross-tab history persistence is retained.

Original source worktrees and their edits remain in place. The two previously deleted coach experiments remain excluded. Historical onboarding prototypes and superseded event-link migration code were not copied into the delivered feature set.

## Decisions at conflicts

- `/` is always the website. `/sign-in` is the normal sign-in form. `/player-signup` is the new flow. Player Home is `/app`; Coach and Guardian destinations remain role-specific. Old `/login` links redirect compatibly.
- PWA/native app entry uses `/app`. Website entry remains `/`.
- Event links use `calendarEventId` + `calendarEventDate` in app code and `calendar_event_id` (text) + `calendar_event_date` (date) in PostgreSQL. The latter matches the already available hosted columns.
- Latest occurrence-picker/pain UI and window rules take precedence over the earlier duplicate implementations. The eight activity types, trained body areas and date-aware form return behaviour are preserved alongside them.
- The earlier `calendar_occurrence_date`/UUID migration is replaced by the compatible new migration. Existing historical columns/rows are preserved during conversion/backfill. A conflicting duplicate link stops migration for review rather than deleting a log.
- Generated service-worker output is rebuilt by Next/Serwist and remains ignored, so older worktree cache manifests are not committed into the integration.
- Existing training logs can save against a backend without `body_areas` when no tags are selected. Selected tags are never silently discarded: an explicit error asks the player to clear the choices until the update is available.

## Database and email verification

Read-only hosted check: [service-check.json](service-check.json).

- Email provider and required confirmation are enabled. The six-digit verification implementation that the user already tested is retained. The public settings API does not expose the live email template/code-length settings. No signup, email send, production data write or template change was performed for this verification.
- Hosted `calendar_event_id` and `calendar_event_date` are available. The earlier `calendar_occurrence_date` field is absent.
- Hosted `body_areas` is absent. The saved feature is now disabled, so this is not a prerequisite for testing the app. Its migration is only needed if the feature is re-enabled later.
- Include `20261105120000_unify_training_calendar_links.sql` in the eventual release. It handles either preview schema and adds canonical occurrence uniqueness without deleting historical logs. The existing `20261029120000_training_calendar_occurrence.sql` is retained for migration-history compatibility.
- Check the hosted migration history before deployment; do not blindly replay the entire migration directory. Back up and validate against the target database, including any existing duplicate event links, before applying pending migrations.

All migrations were applied to a new local PostgreSQL cluster on loopback port 55439, in the isolated `lodario_integration_test` database. Dedicated tests verified recurring/user-scoped link uniqueness, body-area constraints, preservation of old logs, and an idempotent UUID/legacy-date upgrade in `lodario_integration_schema_test`. These tests do not exercise live production writes.

## Validation and preview

- Final production build passed, including lint and TypeScript validation (49 generated pages).
- All **209 Node regression tests pass**. Coverage includes the imported signup, privacy/origin, profile autosave, coach draft, calendar and logging checks plus cross-feature event/body-area and schema-rollout tests.
- Native-wrapper source changes are included; a new Android APK/device build was not produced. The walkthrough includes a touch navigation check.
- Public browser checks cover the landing page, actual Sign in link and Sign Up transition to the new welcome flow. Authenticated account workflows remain in the manual checklist; no live account was created or modified during QA.
- Local preview: `npm run integration:preview` on `http://127.0.0.1:3010` after a build. For editing: `npm run integration:dev`.
- `npm run integration:services` repeats only the read-only public configuration/schema checks.
- On a disk-constrained machine, set `LODARIO_DISABLE_BUILD_CACHE=1` when running `npm run build`; the optional setting disables persistent webpack cache without changing product behaviour.

The local preview points at the existing configured backend. User-initiated saves therefore affect that account's real records. Body-area selection is disabled and no longer requires a hosted database change. Its dormant migration has been tested locally and has not been applied to the hosted project by this worktree.

Use [TEST-CHECKLIST.md](TEST-CHECKLIST.md) for acceptance testing.

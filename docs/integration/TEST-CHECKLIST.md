# Combined features: manual test checklist

Preview: **http://127.0.0.1:3010/**
Branch: `codex/all-features-integration`
Date: 5 November 2026

Use this checklist to record whether the combined version behaves the way you want. A checked box means you personally confirmed the result, rather than only an automated test passing.

## Before testing

- [ ] Use an account you intend to test with. The local preview uses the existing configured Supabase project: saving profiles, logs or calendar items changes that account's real data.
- [ ] Keep the original app available in another tab for comparison.
- [ ] Record the browser/device and account role at the bottom of this document.
- [ ] Note the current database prerequisite: the hosted `body_areas` column is missing. Ordinary logs work without it; saving selected body areas needs the included database migration first. Until then, the form must show a clear error and must not silently discard selections.

## Website and entry routes

- [ ] Open the bare preview address: the public football website appears, rather than the player dashboard.
- [ ] Open the bare address while already signed in: it remains the website; **Open your workspace** takes you to the correct app for your role.
- [ ] Click **Log in**: the normal sign-in form opens at `/sign-in`.
- [ ] Click **Get started free**: the new welcome/signup flow opens at `/player-signup`.
- [ ] Click **Sign Up** on the sign-in form: it opens that same new signup flow.
- [ ] Test the website menu, feature tabs, role previews, FAQ, footer links and mobile menu.
- [ ] Old `/login` links still reach Sign in; `/login?mode=signup` reaches the new signup flow.
- [ ] Sign in as a Player: completed accounts land at `/app`. Coach accounts land at `/coach/dashboard`; Guardian accounts land at `/guardian`.
- [ ] Sign out, then open `/app` or a coach route: private account data is protected by authentication and role checks.

## New signup and onboarding

- [ ] Welcome, Player selection, age/country and account screens appear in the intended order; Back works.
- [ ] A new email receives the existing six-digit verification code. Correct verification continues without requiring another sign-in.
- [ ] An incorrect/expired code shows an error; Resend and Change email work without creating another signup attempt unnecessarily.
- [ ] Refresh during pending verification: the correct pending account is retained, and passwords/codes are not restored into fields.
- [ ] Team-code entry survives the account steps. A valid code joins the intended team; an invalid code shows a useful error.
- [ ] Required consent choices are separate and unchecked. Marketing remains optional and unchecked.
- [ ] Where the selected country/age policy requires Guardian involvement, setup stays behind the correct Guardian checkpoint.
- [ ] Goals, positions, priorities, height and weight save; cm/ft-in and kg/lb conversions are correct.
- [ ] First wellness check-in supports overnight sleep, explicit zero ratings and pain on/off.
- [ ] Processing tips, the real readiness/recommendation result and the success celebration appear only after the relevant save succeeds.
- [ ] A verified but incomplete account can resume its own setup; a different account never receives that draft.
- [ ] Optional schedule setup supports shared training times, independent times when switched off, and separate match times.
- [ ] Conflicting calendar times show an error rather than creating overlapping duplicate events.
- [ ] Complete setup: you land at `/app`, with the saved profile/check-in/calendar data visible.
- [ ] Existing date-of-birth correction and decision notifications still work for the relevant account.

## Player appearance, navigation and profile

- [ ] The latest player styling appears on Home, Log, Calendar and Analytics; the profile has the intended background and sections.
- [ ] Home retains the existing readiness score, today's recommendation, injury guidance and notifications.
- [ ] The account button works on all four main pages, including `/app`.
- [ ] Closing the profile returns to the page you opened it from; a direct profile visit falls back to `/app`.
- [ ] Bottom navigation highlights the correct tab. Swiping follows Home → Log → Calendar → Analytics in both directions.
- [ ] Vertical scrolling, sliders, form controls, open sheets and calendar interactions do not trigger unwanted page swipes.
- [ ] Profile edits autosave; rapid edits keep the final value. Leave, reopen and refresh to verify persistence.
- [ ] A failed save stays visibly unsaved and can be retried. Switching accounts does not apply the prior user's edits.
- [ ] Training availability, days/times, equipment/resources and profile sections save as intended.
- [ ] Email marketing preferences can be enabled/disabled independently of essential account/service emails.
- [ ] Feedback, Guardian links, data export and sign-out controls remain accessible.

## Training and wellness logging

- [ ] The activity selector contains exactly the eight selectable types: **Solo training, Partner training, Team training, Match, Cardio, Gym, HIIT/Plyos, Injury-prevention**.
- [ ] Older **Other/Unclassified** logs remain readable/editable without becoming a ninth selectable option.
- [ ] Duration, intensity, sprinting, optional performance, notes and distance save and reopen correctly.
- [ ] Select a recent, ongoing or soon-starting calendar activity: title, type, duration and the correct occurrence date are prefilled.
- [ ] The event picker uses the latest window: activities ended in the last 24 hours, currently ongoing, or starting within the next hour.
- [ ] Choose **Unscheduled session**: the saved log no longer points to the previously selected calendar event.
- [ ] Link a recurring event: only that occurrence is treated as logged; the next occurrence remains available.
- [ ] Edit/relink an existing log: the same log is updated, its date follows the selected occurrence, and returning to Log shows the saved date.
- [ ] Try logging the same linked occurrence twice: the app directs you to edit the existing session.
- [ ] An overnight or near-midnight activity keeps the correct start/occurrence date.
- [ ] Previous-pain controls restore the intended previous values; switching pain off excludes inactive pain details from the saved log.
- [ ] Wellness accepts genuine zero values; sleep fields fit a narrow phone screen and sleep quality uses the teal colour.
- [ ] Edit and delete a session: the confirmation layout works and the history updates correctly.

## Conditioning body areas — requires the hosted body-area migration

- [ ] Cardio, Gym, HIIT/Plyos and Injury-prevention show Upper body, Core and Lower body controls.
- [ ] Select multiple areas, save and reopen: all selected areas remain selected.
- [ ] Switch to Team/Match/Solo/Partner: the body-area controls disappear and hidden tags are cleared from the saved log.
- [ ] Body-area tags appear where expected in coach/Guardian views and account export.
- [ ] Body-area tags do not independently change the whole-session load; the new conditioning-type multipliers still apply.
- [ ] Before the database update, selected tags produce an explicit error and no false success. Clearing the tags allows an ordinary session to save.

## Player calendar and attendance

- [ ] The view selector shows **Agenda** and **Week**, with the latest player controls/account button.
- [ ] Agenda dates, navigation, activity details and logging shortcuts point to the correct event occurrence.
- [ ] RSVP saves collapse to the intended compact mark. Change a response and confirm it updates immediately in Agenda and event details.
- [ ] A rejected RSVP does not appear saved, and the controls recover so you can retry.
- [ ] Week view scrolls to the intended starting hour and preserves the useful scroll position.
- [ ] Event colours and selected-event styling remain correct; multi-hour event fragments join cleanly with rounded outside corners.
- [ ] Adding/editing recurring player events still respects individual-instance edits and coach-managed read-only restrictions.
- [ ] Calendar reminders stop prompting for an occurrence after its linked log is saved.

## Coach workspace

- [ ] All coach pages use the retained latest light palette consistently: dashboard, teams, overview, players, guardians, analytics, calendar, profile and settings.
- [ ] The standalone Light/Dark switch appears at the top of Settings. It survives navigation, refresh and reopening the browser on this device.
- [ ] Dark mode remains readable; player and Guardian workspaces keep their own appearance.
- [ ] Chart data-point markers remain visible in both themes, with the intended thin dark outline.
- [ ] Team and individual calendar events use their actual built-in/custom type colours in Day and Week views.
- [ ] Save a coach draft: it stays visible to the coach with a dashed outline and Draft label, and remains unpublished to the player.
- [ ] Reopen/review the draft, edit it and publish it: it becomes a normal published event and reaches the intended player/team.
- [ ] Player-created events have a lighter fill, a person icon and a solid outline in the original event colour; coach-published events remain solid.
- [ ] Drafts stay excluded from attendance/history and recommendation calculations.
- [ ] New training types, body areas and existing wellness/session details remain readable in player sheets and Guardian views.

## Analytics and existing behaviour

- [ ] **Sessions only** sits beside the history control in team and player analytics, with a short hover description.
- [ ] Turn it on: charts show dates with published team activity events, including recurring practices/games/gym/custom activities.
- [ ] Tasks, drafts, unrelated teams and individual-only events do not qualify a date. Turning it off restores the full selected history.
- [ ] If no qualifying dates exist, the empty state explains that instead of showing stale data.
- [ ] History selection is retained across pages, browser sessions and tabs using main's newer behaviour.
- [ ] Fatigue/stress curves, genuine zero values, missing-data gaps, team training loads and chart axes retain main's fixes.
- [ ] Support/account-deletion references use `support@lodario.app`.

## Mobile, installed app and finishing checks

- [ ] On a narrow iPhone-sized screen, headers, time controls, profile sections and form buttons fit without overlap or sideways scrolling.
- [ ] On Android/the native wrapper, safe areas, status/navigation bar appearance and offline screen work as intended. The installed app opens the app entry route rather than the website.
- [ ] Keyboard navigation, visible focus, labels and reduced-motion behaviour still work.
- [ ] Refresh or reopen a private route while signed in; the account and destination remain correct.
- [ ] After signing out and switching accounts, no prior user's draft/profile/health data is displayed.

## Results

| Device/browser | Role | Failed item | What happened / screenshot | Desired behaviour |
| --- | --- | --- | --- | --- |
| | | | | |
| | | | | |
| | | | | |

## Restarting this preview

From this worktree, `npm run integration:preview` serves the existing production build on port 3010. Use `npm run integration:dev` for editing with hot reload. Do not run both on the same port or build while a development server is using the same `.next` directory.

The deployment/schema prerequisites and automated validation are recorded in [IMPLEMENTATION.md](IMPLEMENTATION.md).

# App changes: short test checklist

Preview: http://127.0.0.1:3010/

Use your testing account: the preview uses the existing backend, so saves affect that account.

## Sign-up and sign-in routes

- [ ] Log in opens `/sign-in`; Sign Up/Get started opens the new flow at `/player-signup`.
- [ ] Signing in reaches the correct app: Player `/app`, Coach `/coach/dashboard`.
- [ ] An incomplete player account resumes setup; completed accounts reach Home.

## Onboarding

- [ ] Go through the new flow, including email-code verification, profile, goals and optional team code.
- [ ] Save the first wellness check-in and review the readiness/recommendation result.
- [ ] Add or skip the optional weekly schedule, then finish at player Home.
- [ ] Leave setup partway through, sign in again, and check that your own progress resumes correctly.

## Player app changes

- [ ] Review the new appearance, account/profile screen, bottom navigation and swiping between pages.
- [ ] Change profile/training settings, leave and reopen: the final edits are saved.
- [ ] Log training with the eight activity types. Upper body, Core and Lower body controls must stay hidden.
- [ ] Select a calendar session, save it, then edit/delete it. The correct event/date is linked without duplicates.
- [ ] Check the previous-pain shortcut and wellness/sleep controls.
- [ ] Try Agenda and Week views, event details and changing RSVP responses.

## Coach app changes

- [ ] Review the latest coach design across the pages you use; switch Light/Dark in Settings and refresh.
- [ ] Check player/team calendar colours and the different appearance of player-created events.
- [ ] Save a draft, reopen/review it and publish it; check the result in the player's calendar.
- [ ] Try Sessions only in team/player analytics and change the history range.
- [ ] Confirm the player logs/profile changes appear correctly in coach views.

For anything that feels wrong, note **which screen, what happened, and what you wanted instead**. A screenshot is useful.

# Lodario beta support process

**Address:** `support@lodario.app`

The public support address forwards to the existing Gmail inbox. Keep the internal Gmail SMTP login unchanged; feedback and account-deletion requests use the public support address.

## Intake rules

- Use the feedback categories: bug, account access, privacy/export/deletion, general.
- Never request passwords, tokens, payment details, government IDs or detailed medical records.
- Use request IDs, route, approximate time, browser/device and safe reproduction steps.
- Keep mailbox access limited and enable strong account security.

## Handling

| Request | Process |
| --- | --- |
| Bug | Reproduce with disposable data; record safe steps; prioritise security/data-loss bugs |
| Account recovery | Direct to password reset; verify ownership through the account email; never accept a password |
| Privacy/export | Direct to self-service export; investigate failures by request ID; do not email exports casually |
| Deletion failure | Confirm recent sign-in and Coach ownership block; do not manually delete unrelated data |
| Correction | Verify identity and use a reviewed trusted procedure; DOB correction remains support-operated |
| Security report | Acknowledge promptly, preserve safe evidence, contain access, follow incident process |
| Serious injury/medical message | State Lodario is not medical care; direct urgent concerns to qualified/emergency help; do not provide diagnosis |
| Abuse | Preserve minimum evidence, restrict access where justified, investigate team/account relationship |

## Date-of-birth correction intake

The restricted-player and Profile forms use `POST /api/account/dob-correction` with the signed-in user's JWT. The endpoint saves through `player_request_dob_correction`, reads the stored request, then emails its original DOB, requested DOB, explanation, account email and reference to `support@lodario.app` using the existing server-side SMTP configuration (`GMAIL_SMTP_USER`, `GMAIL_SMTP_APP_PASSWORD`, `EMAIL_FROM`). The form explains this sharing before submission. Sending the email does not change the DOB or grant access.

The source record remains in `public.player_date_of_birth_corrections`. If mail fails, the form displays the saved reference and offers a notification-only retry or a support-email link. Reopening the form finds the caller's existing open request, including requests saved before email notification was implemented. Matching submissions reuse that request; a different open request is not overwritten. Do not assume the old database-only requests were emailed automatically.

The email has **Review request in Supabase**, **Approve in Supabase**, and **Decline in Supabase** buttons. Each opens the configured project's SQL editor with a single-request query already filled in. Sign in with an authorized Supabase operator account, review the action, and press **Run**. Clicking a link alone never executes a decision, so mail scanners and forwarded emails cannot approve a request. No service key or approval bearer token is embedded in the email.

Verify account ownership and required Guardian confirmation before approval, using the trusted `review_player_dob_correction` procedure in [country-beta-status.md](country-beta-status.md). Approval recalculates country-based eligibility; rejection leaves the existing DOB and restrictions intact. SMTP acceptance confirms that a notification was sent, not that it reached the recipient's inbox. No live correction email or actual review decision is performed by the automated tests.

The prefilled-link format is supported by Supabase Studio's [`content` deep-link handling](https://github.com/supabase/supabase/blob/master/apps/studio/components/interfaces/SQLEditor/useSnippetEditor.ts). Hosted project links derive from the server's configured Supabase URL, never from player input. Local/custom Supabase hosts open the dashboard's project picker instead.

## Priority

- **Immediate:** suspected cross-user access, account takeover, secret exposure, deletion of the wrong data, Guardian/under-18 bypass.
- **Same day:** export/deletion failures, repeated authentication outage, health data in logs.
- **Normal queue:** non-blocking bugs, usability and general feedback.

## Retention

The installed maintenance task enforces this for app-generated feedback and mail carrying the **Lodario Support** Gmail label. Apply that label to manual support conversations at intake. See [current operations and DOB correction procedure](country-beta-status.md).

Retain feedback and support emails for 12 months from receipt, then delete them from the mailbox and recoverable mail folders. Delete unnecessary quoted sensitive content sooner where practical. The product does not accept feedback attachments. Error/security logs associated with a support case retain their separate 30-day limit.

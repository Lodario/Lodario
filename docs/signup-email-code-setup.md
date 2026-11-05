# Signup confirmation by email code

The player signup screen and normal signup form now use Supabase email OTP verification. The user requested four digits and then selected native **six-digit** codes after confirming Supabase supports only 6–10 digits.

## Verify these hosted values before changing anything

The user has already tested the code flow successfully. Keep the working hosted template/settings unless verification identifies a mismatch. The 5 November integration check confirmed email signup and required confirmation are enabled; the public endpoint does not expose the live template or code-length settings. No email settings were changed during integration.

Editing `supabase/config.toml` changes local Supabase only; it does not update the hosted project. The values below are the expected configuration, rather than an instruction to replace a working setup.

The hosted email template is project-wide. Apply it alongside the updated app so older builds that still expect a link are not left without a code-entry screen. The current worktree preview already contains the new screen; this task does not deploy the production app.

1. In Supabase Dashboard, open the Lodario project's **Authentication** settings and the **Email** provider settings.
2. Keep email signup enabled and turn **Confirm email** on. Set **Email OTP length** to **6**, **Email OTP expiration** to **600 seconds** (10 minutes), and the minimum interval between emails to **60 seconds**. Keep the existing SMTP sender and credentials.
3. Open Authentication's **Email templates** / **Emails** area and choose **Confirm signup**.
4. Set the subject to **Your Lodario confirmation code**.
5. Only if the current signup email does not provide the working code, replace the email body with [the code-only template](../supabase/templates/confirmation-code.html). It displays `{{ .Token }}` and contains no confirmation URL, token-hash link or redirect URL. Do not truncate the token or replace it with a browser-generated number.
6. Save the template and settings. Existing emails are unchanged; use a newly requested code after saving.

Minimal body, if a plain template is preferred:

```html
<h2>Confirm your Lodario email</h2>
<p>Enter this six-digit code in Lodario:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>The code can be used once and expires within 10 minutes. Never share it.</p>
<p>If you did not start signing up, you can ignore this email.</p>
```

## Behaviour and verification

- Supabase generates and validates the code. The app calls `verifyOtp({email,token,type:'email'})`, which establishes the authenticated session without navigating away.
- Resend uses `auth.resend({type:'signup',email})`, not another signup request. The UI persists a 60-second resend cooldown; provider expiry, attempt limits and email limits remain authoritative.
- Paste, numeric keyboards and `one-time-code` autofill are supported. Codes and passwords are never saved in drafts or logs.
- Change email retains DOB/country, team context and other signup choices. Invalid/expired codes keep the user on code entry with a clear message. Guardian and consent gates still run after successful verification.
- A previously verified signup handoff can resume after a reload only after the same server account/email is verified again. Ordinary signup links start at Welcome. There is no new confirmation-link redirect or automatic linking via URL.
- Local email confirmations are enabled in `supabase/config.toml`, with the same six-digit configuration and template. Local email messages are available in the local Supabase email viewer.
- Password-reset and secure Guardian-invitation links are separate flows and are unchanged.

After applying hosted settings, test one fresh signup: receive a six-digit code with no confirmation link, enter an incorrect code, enter the correct code, confirm onboarding continues without a second sign-in, reload while pending, and check Resend and Change email. Do not print real codes, tokens or passwords in test output.

Sources: [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates), [OTP length configuration](https://supabase.com/docs/guides/local-development/cli/config#auth.email.otp_length), [verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp), [resend](https://supabase.com/docs/reference/javascript/auth-resend).

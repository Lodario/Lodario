import { supabase } from './supabase';
import { MARKETING_EMAIL_CONSENT_TEXT, MARKETING_EMAIL_CONSENT_VERSION } from './signup-consent';

export function marketingEmailsRequested(metadata: Record<string, unknown> = {}): boolean {
  const preference = metadata.marketing_email_preference ?? metadata.marketing_signup_preference;
  return typeof preference === 'object' && preference !== null
    && 'requested' in preference && preference.requested === true;
}

// Account preference only. Like signup metadata, this is not trusted campaign consent.
export async function saveMarketingEmailPreference(userId: string, requested: boolean): Promise<void> {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || session?.user.id !== userId) throw new Error('Sign in again to update your email preferences.');
  const { data, error } = await supabase.auth.updateUser({ data: {
    marketing_email_preference: {
      requested,
      version: MARKETING_EMAIL_CONSENT_VERSION,
      text: MARKETING_EMAIL_CONSENT_TEXT,
      source: 'account_settings',
      status: 'pending',
    },
  } });
  if (error || data.user?.id !== userId) throw new Error('Your email preference could not be saved. Please try again.');
}

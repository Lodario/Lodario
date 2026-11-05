type Correction = {
  id: string;
  original_date_of_birth: string;
  requested_date_of_birth: string;
  reason: string;
  status: string;
};

function escapeHtml(value: string) {
  return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

/** Links prepare SQL in the dashboard; only the signed-in operator can run it. */
export function buildDateOfBirthCorrectionEmail(correction: Correction, supabaseUrl: string, accountEmail?: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(correction.id)) throw new Error('Invalid correction reference.');
  const hostname = new URL(supabaseUrl).hostname;
  const project = /^([a-z0-9-]+)\.supabase\.co$/i.exec(hostname)?.[1] ?? '_';
  const dashboard = `https://supabase.com/dashboard/project/${project}/sql/new`;
  const reviewSql = [
    '-- Review this single Lodario correction request.',
    'SELECT c.id AS request_reference, u.email AS account_email,',
    '  c.original_date_of_birth, c.requested_date_of_birth, c.reason,',
    '  c.status, c.category_change AS guardian_review_required, c.created_at',
    'FROM public.player_date_of_birth_corrections AS c',
    'JOIN auth.users AS u ON u.id = c.player_user_id',
    `WHERE c.id = '${correction.id}'::uuid;`,
  ].join('\n');
  const decisionSql = (approve: boolean) => [
    `-- ${approve ? 'APPROVE' : 'DECLINE'} this single date-of-birth correction.`,
    '-- Verify account ownership and any required Guardian confirmation before approval.',
    '-- Press Run to confirm your decision. Opening this link does not change anything.',
    'SELECT public.review_player_dob_correction(',
    `  '${correction.id}'::uuid,`,
    `  ${approve ? 'TRUE' : 'FALSE'},`,
    `  '${approve ? 'Approved' : 'Declined'} by support from the correction request email.'`,
    ');',
  ].join('\n');
  const link = (sql: string) => {
    const url = new URL(dashboard);
    url.searchParams.set('content',sql);
    return url.toString();
  };
  const links = {review:link(reviewSql),approve:link(decisionSql(true)),decline:link(decisionSql(false))};
  const account = accountEmail || 'See account details in Supabase';
  const text = [
    'Lodario — date-of-birth correction request',
    `Account: ${account}`,
    `Current date of birth: ${correction.original_date_of_birth}`,
    `Requested date of birth: ${correction.requested_date_of_birth}`,
    `Reason:\n${correction.reason}`,
    `Status: ${correction.status.replaceAll('_',' ')}`,
    `Request reference: ${correction.id}`,
    `Review request in Supabase:\n${links.review}`,
    `Approve in Supabase:\n${links.approve}`,
    `Decline in Supabase:\n${links.decline}`,
    'Click a button, sign in to your Supabase project, then press Run to confirm. The query is already filled in.',
    'Verify account ownership and required Guardian confirmation before approving. Approval recalculates age and country restrictions; it does not bypass them.',
    'Opening or forwarding this email does not approve or decline the request.',
  ].join('\n\n');
  const button = (label: string, href: string, primary=false) => `<a href="${escapeHtml(href)}" style="display:block;margin:12px 0;padding:15px 18px;text-align:center;text-decoration:none;font-weight:bold;border-radius:12px;border:1px solid ${primary?'#ffad33':'#555550'};background:${primary?'#ffd84d':'#242423'};color:${primary?'#090a0d':'#ffffff'}">${label}</a>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:28px 16px;background:#090a0d;color:#f8f9fa;font-family:Arial,sans-serif"><table role="presentation" style="width:100%;max-width:540px;margin:auto;border-collapse:collapse"><tr><td style="padding:28px;background:#181817;border:1px solid #343433;border-radius:18px">
<p style="margin:0 0 24px;font-size:26px;font-weight:bold;color:#ffad33">Lodario</p><h1 style="font-size:24px;margin:0 0 20px">Date-of-birth correction</h1>
<p style="line-height:1.6"><strong>Account</strong><br>${escapeHtml(account)}</p>
<table role="presentation" style="width:100%;border-collapse:collapse;background:#242423"><tr><td style="padding:16px"><span style="color:#b5b5bc">Current date of birth</span><br><strong>${escapeHtml(correction.original_date_of_birth)}</strong></td><td style="padding:16px"><span style="color:#b5b5bc">Requested date of birth</span><br><strong style="color:#ffd84d">${escapeHtml(correction.requested_date_of_birth)}</strong></td></tr></table>
<h2 style="font-size:16px;margin:24px 0 10px">Why the player requested this</h2><p style="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;color:#d5d5db">${escapeHtml(correction.reason)}</p>
<p style="font-size:13px;color:#b5b5bc">Status: ${escapeHtml(correction.status.replaceAll('_',' '))}</p>
${button('Review request in Supabase',links.review)}${button('Approve in Supabase',links.approve,true)}${button('Decline in Supabase',links.decline)}
<p style="font-size:14px;line-height:1.6;color:#b5b5bc">Click a button, sign in to Supabase, then press <strong style="color:#ffffff">Run</strong> to confirm. Everything is already filled in.</p>
<p style="font-size:13px;line-height:1.6;color:#b5b5bc">Verify account ownership and required Guardian confirmation before approving. Age and country rules are recalculated after approval.</p>
<p style="font-size:12px;line-height:1.6;color:#8f8f98">Opening this email or a button does not change the account. Request reference: ${escapeHtml(correction.id)}</p>
</td></tr></table></body></html>`;
  return {subject:`Lodario Support: date-of-birth correction ${correction.id}`,text,html};
}

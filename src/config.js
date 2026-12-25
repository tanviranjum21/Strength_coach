/**
 * Public settings. Both Supabase values are safe to publish: supabase/schema.sql is what keeps each
 * person's data private. Never put a secret or service_role key here.
 * Leave them empty to run the app without accounts.
 */
export const config = {
  siteUrl: 'https://my-strength-coach.vercel.app/',
  supabaseUrl: 'https://yqnocbdpjsdndtauyxvs.supabase.co',
  supabaseKey: 'sb_publishable_m1aVi7H110pBz7OaaNyjMw_7EHrBceY',
  /** Names this site to the phones' notification services. Its private half is a secret on Vercel. */
  pushKey: 'BPzNTzsMwsDGMijF1OuQ_0lmCpZU2SCwEQspuHoP_OrxZW0amxeMRhWjR4mVGrr1N06xRw3dN2ZhLZzHNdrgqRk',
  /** Turn on once supabase/reminders.sql is installed and a test email has arrived. */
  emailReminders: false,
};

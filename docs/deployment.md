# Deployment

The app is static files, so any static host works. `npm run build` writes them to `out/`.

## Vercel

The live site is on Vercel, linked to this repository. Every push to `main` goes live by itself, usually within a
minute. The build command is `npm run build` and the output directory is `out`.

Vercel does not wait for the tests on GitHub, so run them before pushing: `npm run lint`, `npm test` and
`npm run test:e2e`.

Versions from before 26 December 2026 were built with another command, so redeploying one of those may fail.

## The old address

GitHub Pages still serves the `main` branch at the first address. `src/legacy-redirect.js` sends visitors on, except
people whose browser holds entries that never reached an account, because browsers cannot carry those across. Pages
needs `index.html` in the root of the repository, which is why it is there.

## Accounts

1. Create a [Supabase](https://supabase.com) project.
2. Open the SQL Editor, paste [`supabase/schema.sql`](../supabase/schema.sql) and run it.
3. Under Authentication, URL Configuration, set the Site URL to the address of your site.
4. Put the project URL and the **publishable** key in `src/config.js`. Both are safe to publish.

Never put a secret or `service_role` key in this repository.

## Phone notifications

1. Make a pair of keys with `npx web-push generate-vapid-keys`. Put the public one in `src/config.js` and
   `api/push.mjs`, and save the private one in Vercel as the environment variable `VAPID_PRIVATE_KEY`.
2. `api/push.mjs` must be part of the deployment itself, because Vercel looks for functions before the build runs. The
   linked repository takes care of that.
3. In the Supabase SQL Editor, run [`supabase/reminders.sql`](../supabase/reminders.sql). It contains the address
   of the live site, so change that first if yours is different.
4. In the app, open **Days and reminders**, turn notifications on and choose **Send a test**.

## Reminder emails

The database sends these itself, through [Brevo](https://www.brevo.com).

1. Verify a sender address in Brevo and create an API key.
2. In the Supabase SQL Editor, run [`supabase/reminders.sql`](../supabase/reminders.sql). It contains the address
   of the live site, so change that first if yours is different.
3. Run the line below in the same place, with your own values. The key is stored encrypted in Supabase Vault.

   ```sql
   select private.setup_email('YOUR-BREVO-KEY', 'YOUR-SENDER-EMAIL');
   ```

4. When the test email arrives, set `emailReminders` to `true` in `src/config.js` and deploy.

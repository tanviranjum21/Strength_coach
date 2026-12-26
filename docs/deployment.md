# Deployment

The app is static files, so any static host works. `npm run build` writes them to `out/`.

## Vercel

The live site is on Vercel. The project is not linked to this GitHub account, so its build command fetches the public
repository itself:

```bash
git clone --depth 1 https://github.com/tanviranjum21/Strength_coach.git src && node src/scripts/build.js && mv src/out out && git -C src rev-parse HEAD
```

The output directory is `out` and the install command is empty. A push does not deploy by itself: choose **Redeploy**
in Vercel. Linking the repository in Vercel would make deploys automatic. Then the build command is just
`npm run build`.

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
2. `api/push.mjs` must be part of the deployment itself, because Vercel looks for functions before the build runs. A
   linked repository does this by itself. Without one, upload the file again whenever it changes.
3. In the Supabase SQL Editor, run [`supabase/reminders.sql`](../supabase/reminders.sql). It contains the address
   of the live site, so change that first if yours is different.
4. In the app, open **Training days and reminders**, turn notifications on and choose **Send a test**.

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

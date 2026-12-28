# Lunethorn private staging

[Open the private preview](https://lunethorn-git-staging-lameizanakis-projects.vercel.app/) · [Vercel project](https://vercel.com/lameizanakis-projects/lunethorn) · [Railway staging](https://railway.com/project/48a9ad23-dbfb-418d-81c3-4b73ae3c718a)

## Sign in

1. Open the preview and sign in to the Vercel account on the project. Vercel Authentication protects access to this preview. No public production site is configured.
2. Listen as a guest, or open Profile and create a separate Lunethorn test account. Use a unique test password. There is no email delivery, recovery or Google login on staging. The local laptop database and downloads are independent.
3. To enable the sole administrator, verify the intended listener's Account ID in their signed-in Profile. Set `OWNER_ID` on Railway's `lunethorn-api` service to that UUID, deploy the variable change and reload Profile. Check that **Manage catalog** appears only for that account. Neither the first signup nor an email address grants ownership.

## Hosting

- Vercel builds the static app from `staging` using Node 24, `npm ci`, `NEXT_PUBLIC_LUNETHORN_HOSTED=1 npm run build` and output `release`. The separate function in `api/relay.js` forwards same-origin requests to Railway. Only the app's secure session cookie is forwarded. Keep `LUNETHORN_API_ORIGIN` and the sensitive `LUNETHORN_PROXY_SECRET` scoped to Preview. Leave Git auto-deploys off while validating the private trial.
- Railway runs `server/Dockerfile` on port 8080. Its health check is `/health`. Startup checks the private bucket and initializes PostgreSQL records and Better Auth tables. The API requires the same server-only relay secret and a separate `BETTER_AUTH_SECRET`. Use the service domain from `RAILWAY_PUBLIC_DOMAIN` and reference the private Postgres `DATABASE_URL`. Keep the database private.
- Set `MEDIA_BUCKET`, `MEDIA_ENDPOINT`, `MEDIA_REGION`, `MEDIA_ACCESS_KEY_ID` and `MEDIA_SECRET_ACCESS_KEY` using [Railway bucket references](https://docs.railway.com/storage-buckets#variable-references). Bundled audio stays on Vercel. New owner uploads use the private bucket via the API. Originals remain with the owner. The current importer accepts up to 60 seconds and 32 MB, converts to mono and adjusts levels. Prepare seamless loops before importing.

## Release procedure

1. Review the candidate commit. Run `npm ci`, `npm run build`, `npm run typecheck`, `npm test`, `npm run test:hosted-account`, `npm run test:browser` and `npm run test:a11y`. Keep local test servers separate from hosted previews.
2. For API changes upload the reviewed backend to Railway using `railway up --project 48a9ad23-dbfb-418d-81c3-4b73ae3c718a --environment staging --service lunethorn-api --detach` from a clean checkout. The Railway account did not have a GitHub source link at setup. Check for a successful deploy and a healthy API before updating the frontend.
3. Push the reviewed branch and explicitly deploy that revision as a protected Vercel **Preview**. Confirm the deployment target, commit, project and branch alias. A production build is a separate decision.
4. Verify signed-out preview protection, sign-in, audio, download and offline reopen. Open `/update` with an older tab open and check that the library survives the update. The recovery page is independent of the cached React app.
5. For a failed preview, redeploy the previous working frontend and compatible backend. Keep database changes additive and back up data before incompatible migrations. Code rollback does not revert PostgreSQL or object storage.

## Before a public release

Use separate production credentials, data and media. Complete email confirmation, password recovery and Google sign-in. Check backup restoration, cost alerts, data deletion, recording rights and owner upload permissions. Test the real iPhone 15 in Safari and the installed app with the laptop off. Check intermittent events, timers and playback across 30 minutes of screen lock. See the [listening log](playback-tests.md).

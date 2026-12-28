# Archived Cloudflare and Supabase proposal

The [active staging deployment](deployment.md) uses Vercel and Railway. This earlier proposal describes the alternative implementation.

No site or hosted resource was provisioned. The local build uses the Node API in `scripts/api.mjs` and a laptop SQLite database. This lets the owner test sign-in, guest merging, sync, sharing and access controls on a private network without provisioning services. Local accounts are for tests, have a seven-day session and do not confirm email. Do not reuse a personal password.

## Hosted implementation

The browser chooses Supabase Auth only when both public build variables below are present. The same-origin handler in `functions/api/[[path]].ts` verifies access tokens, checks the configured owner, validates inputs and calls the same handlers as the local server. Upload data goes to an R2 binding. The original masters stay with the owner. The public catalog references only published versions. The static export includes the initial audio collection.

| Setting | Location | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Build | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Build | Browser-safe publishable or anonymous key |
| `SUPABASE_URL` | Pages Functions | Same project |
| `SUPABASE_SERVICE_ROLE_KEY` | Pages Functions secret | Server-only data access |
| `OWNER_ID` | Pages Functions | Sole owner's verified Auth user UUID |
| `MEDIA` | Pages Functions binding | Private R2 delivery bucket |

Do not use public variable names for server secrets. Keep credentials outside the repository. Local SQLite accounts are independent of hosted Supabase accounts.

The migration `supabase/migrations/0001_records.sql` creates a private, versioned JSON record store. It uses row-level security and denies browser roles direct table access. The API derives ownership from the verified identity. User libraries store mixes, favorites, reduced motion and guest-import markers in a single revision. Share snapshots, publication state, source evidence and rate counters use separate keys. This is a smaller physical schema than the suggested normalized tables. Before scaling, index link ownership and catalog usage and split out large libraries. The current quotas are 600 mix rows including deletion records and 500 favorites per library.

## Before a hosted trial

1. Review the migration in an isolated Supabase project. Verify direct anonymous and authenticated table requests are denied. Enable email with confirmation, set up verified outbound mail and configure Google OAuth with approved redirect URLs for the test origin and `/profile`.
2. Once hosting is separately approved, use `npm ci`, `npm run build`, the `release` directory, the root `functions` directory and the bindings above. Serving the static directory alone omits the API. Do not use the local Node authentication server as a public service.
3. Verify signup, confirmation, password recovery, OAuth return, token expiry, sign-out and offline edits on the hosted origin. The local preview does not include a password-reset screen. Check both anonymous and signed-in sharing and revoke behavior. Test with a guest, two separate users and the verified owner. Compare direct API responses to UI behavior.
4. Review storage cleanup for retired versions, account deletion, access logs, quotas, database backups, rate limits and abuse handling. Confirm rights for all audio and dependency redistribution before publishing. Keep the store private, require HTTPS, and keep private API results out of shared caches.

Hosted behavior, production hardening, identity provider configuration, email delivery and live costs have not been verified. See [Supabase row security](https://supabase.com/docs/guides/database/postgres/row-level-security) and [server-side user verification](https://supabase.com/docs/reference/javascript/auth-getuser).

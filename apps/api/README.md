# @fixxy/api

NestJS + TypeScript API on **Cloud Firestore + Firebase Auth** (`firebase-admin`) for FIXXY MOTORSERVICE.
Contract: `../../docs/API.md`. Collections stay compatible with the legacy Vue app: `products`, `orders`, `appointments`, `users`
(plus internal `appointmentSlots`, `userLocks`, `codes`, which only exist to make transactions race-free).

```bash
pnpm install
pnpm --filter @fixxy/shared build           # the API consumes @fixxy/shared's built dist/
cp apps/api/.env.example apps/api/.env      # FIREBASE_PROJECT_ID + GOOGLE_APPLICATION_CREDENTIALS (service account JSON)
pnpm --filter @fixxy/api dev                # http://localhost:4000/api
```

Admins: set `role: "admin"` on `users/{uid}` in the Firebase console (the API never writes `role` from client input).

## Scripts
- `test` - runs vitest inside `firebase emulators:exec --only firestore,auth --project demo-fixxy` (Java required). Nothing real is touched.
- `emulators` - start the Firestore + Auth emulators for manual testing.
- `build` - tsc, then bundles the Cloud Functions source into `dist/functions/` (see `scripts/bundle-functions.ts`).
- `db:seed [--apply]` / `db:backfill [--stock=N] [--apply]` - operator scripts; **dry-run unless `--apply`**, and they print the target project first.

## Deploy (owner only; never automated)
`firebase.json` at the repo root defines Firestore rules/indexes and the `api` 2nd-gen function (asia-southeast1, Node 20).
```bash
firebase deploy --only firestore:rules,firestore:indexes --project fixxymotorservice
firebase deploy --only functions --project fixxymotorservice    # predeploy builds and installs the function's dependencies
```

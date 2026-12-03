# FIXXY web (apps/web)

Next.js 16 (App Router), React 19, TypeScript, Tailwind v4. Talks only to the REST API (`docs/API.md`); it never reads Firestore.

## Run

```bash
cp apps/web/.env.example apps/web/.env.local   # fill in the Firebase web config
pnpm --filter @fixxy/web dev                   # http://localhost:3200
pnpm --filter @fixxy/web test | typecheck | build
```

## Auth (Firebase)

- Project: `fixxymotorservice`. The browser uses only `firebase/app` and `firebase/auth` (email/password and Google).
- Env: `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID`, and `NEXT_PUBLIC_API_URL`. These are public by design.
- Without the Firebase variables the site still works for browsing; sign-in pages show a "not set up" notice.
- Every API call sends `Authorization: Bearer <await user.getIdToken()>`; the SDK refreshes the token.
- Register: create the account, set `displayName`, then `PATCH /me { fullName }` so the API stores it.
- Google sign-in needs the provider enabled (Authentication > Sign-in method) and the site's domain under Authorized domains.
- Ids are Firestore auto-ids (case-sensitive, not UUIDs).
- Product images from the old site may be base64 `data:` URLs: they are shown, but the admin form never saves a new one.

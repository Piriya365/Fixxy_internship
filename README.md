# FIXXY MOTORSERVICE

Website for a car repair shop: online service booking, an auto-parts shop, customer account and an admin console.

pnpm monorepo:

| Path | What | Stack |
|---|---|---|
| `apps/web` | Website (port 3200) | Next.js App Router, React 19, TypeScript, Tailwind CSS v4, Firebase Auth (Web SDK) |
| `apps/api` | REST API (port 4000, prefix `/api`) | NestJS, TypeScript, Cloud Firestore + Firebase Auth via `firebase-admin` |
| `packages/shared` | Types, statuses, business rules, service catalog | TypeScript |
| `docs/API.md` | HTTP contract between web and api | |

Firebase project: `fixxymotorservice` (`.firebaserc`). The web app only signs users in; all data goes through the API.
`firestore.rules` denies all client access (`firebase-admin` bypasses rules). The API keeps the legacy collections
(`products`, `orders`, `appointments`, `users`) so data from the old Vue app still reads correctly.

## Run locally

```bash
pnpm install
cp apps/api/.env.example apps/api/.env        # FIREBASE_PROJECT_ID, GOOGLE_APPLICATION_CREDENTIALS (service account JSON, never commit it)
cp apps/web/.env.example apps/web/.env.local  # NEXT_PUBLIC_FIREBASE_*, NEXT_PUBLIC_API_URL
pnpm dev                                       # web :3200 + api :4000
```

Make an admin: in the Firebase console set `role: "admin"` on `users/{uid}`.

Legacy products have no `stock`/`category` and read as out of stock until backfilled:
`pnpm --filter @fixxy/api db:backfill --stock=10` (dry run), then add `--apply`.

## Languages (English / Thai)

Every page is served under `/en/...` or `/th/...` (next-intl, `apps/web/i18n/`). URLs without a locale redirect to English,
or to Thai once a visitor picks ไทย in the header switch (`NEXT_LOCALE` cookie, see `next.config.ts`). Text lives in
`apps/web/messages/{en,th}/<area>.json`, one file per area; both languages must have the same keys
(`i18n/messages.test.ts`). Links and redirects use `@/i18n/navigation`, not `next/link`. Thai dates use the Buddhist
year. Product data from the API is not translated.

## Checks

```bash
pnpm typecheck
pnpm test        # api tests run on the Firestore + Auth emulators (needs Java), project demo-fixxy
pnpm build       # api build also bundles the Cloud Function into apps/api/dist/functions
```

## Deploy (run by the owner)

```bash
firebase deploy --only firestore:rules,firestore:indexes --project fixxymotorservice
firebase deploy --only functions --project fixxymotorservice   # API as function `api` in asia-southeast1
```

The Next.js app runs on Cloudflare Workers (worker `fixxymotorshop`) through OpenNext (`apps/web/wrangler.jsonc`,
`apps/web/open-next.config.ts`). Workers Builds settings: root directory `apps/web`, build command `pnpm cf:build`,
deploy command `pnpm cf:deploy`, and the `NEXT_PUBLIC_*` values from `apps/web/.env.example` set as **build** variables
(they are baked in at build time). Point `NEXT_PUBLIC_API_URL` at the function's Cloud Run URL
(`https://api-…a.run.app/api`) rather than Hosting's `/api` rewrite: it skips a hop. `pnpm --filter @fixxy/web cf:preview` runs the built worker locally.

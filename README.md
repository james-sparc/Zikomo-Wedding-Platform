# Zikomo

Zikomo manages wedding programmes, guest attendance and gift procession queues. The shared Expo application runs on web, iOS and Android. An Electron shell packages the same web export for Windows and macOS. Supabase provides PostgreSQL, authentication, storage and realtime events.

## Local setup

Install Node.js 22.12 or newer and Docker Desktop. From the repository root run:

```sh
npm ci
npm run db:start
npm run db:reset
```

Copy `apps/client/.env.example` to `apps/client/.env`. Use the local URL and anon key printed by `npx supabase status`. Never put a service role key in the client. Run `npm run dev` and choose web, iOS or Android. On a physical device, use the development computer's LAN address in the Supabase URL and ensure the firewall permits access. iOS simulators require macOS and Xcode. Android emulators require Android Studio.

The local seed creates two accounts, `couple@zikomo.test` and `mc@zikomo.test`, with password `LocalDemo123!`. These are for local development only. Local email confirmation is disabled. Configure real auth providers and email delivery in staging and production.

## Desktop

Set the client environment first, then run `npm run build:web`. Install the Electron binary with `npm rebuild electron` if installation skipped it. Run `npm run desktop` to open the exported app. Build installers with `npm run build:desktop` on the target operating system. Signing and notarization require platform credentials.

An unconfigured build also offers a connection screen for the Supabase URL and public key. Apply the Zikomo migrations to that project first. Set the canonical web URL at build time for shareable invitation and private editing links.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run test:db
npx playwright install chromium
npm run test:e2e
npm run build:web
```

The embedded database tests exercise PostgreSQL migrations and selected policies. Browser tests use a simulated API. Run the staging checks in [the test plan](docs/test-plan.md) for provider, device and network coverage.

## Repository

- `apps/client` contains the universal interface and routes.
- `apps/desktop` contains the desktop shell.
- `packages/domain` contains shared types, permissions, formatting and queue logic.
- `supabase/migrations` contains the database and API contract.
- `supabase/functions` contains notification delivery and cover scanning.
- `reference/template` preserves the supplied visual template.
- `docs` contains architecture, security, design and operations guidance.

See [deployment](docs/runbooks/deploy.md), [launch readiness](docs/launch.md) and [progress](docs/PROGRESS.md).

See the [plan review](docs/plan-review.md) and [Rust desktop assessment](docs/rust-desktop-assessment.md) for acceptance gaps and the proposed Tauri migration.

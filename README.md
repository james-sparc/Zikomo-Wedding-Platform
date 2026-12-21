# Gather

Gather manages events, wedding programmes, guest attendance and gift procession queues. The shared Expo application runs on web, iOS and Android. Tauri packages the web export for Windows and macOS. Supabase provides PostgreSQL, authentication, storage and realtime events.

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

Set the client environment first. Install Rust stable and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for the target OS. Run `npm run build:desktop` to export the web app and build a Tauri installer on Windows or macOS. Run `npm run dev --workspace @gather/tauri` after building the web export for local development. Signing and notarization require platform credentials.

Electron remains available as a fallback with `npm run build:web`, `npm run desktop` and `npm run build:electron`. Remove it after the Tauri builds and device checks pass.

An unconfigured build also offers a connection screen for the Supabase URL and public key. Apply the Gather migrations to that project first. Set the canonical web URL at build time for shareable invitation and private editing links.

For Tauri sign-in and password recovery, allow `gather://auth/callback` in Supabase Auth redirect URLs. Test the installed app’s deep links on each OS.

## Events and room entry

Create an event from the home screen, choose its type and share its invitation QR or join code. Types include weddings, conferences, meetings, workshops, birthdays, festivals, corporate, community, religious and other events. Wedding workspaces retain procession tools. For open events, attendees can register and save their personal QR. Invite-only events require access approval. Owners add rooms under **Rooms**. Staff select a room and scan an attendee QR to mark the attendee present automatically. Display the room QR at its entrance so attendees can scan it and check themselves in. Repeated scans retain the original attendance record.

Room check-in currently requires a network connection. Room QR codes and personal QR codes are bearer credentials, so share them carefully. A room QR can be scanned from another location if copied.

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
- `apps/tauri` contains the Rust desktop shell. `apps/desktop` contains the Electron fallback.
- `packages/domain` contains shared types, permissions, formatting and queue logic.
- `supabase/migrations` contains the database and API contract.
- `supabase/functions` contains notification delivery and cover scanning.
- `reference/template` preserves the supplied visual template.
- `docs` contains architecture, security, design and operations guidance.

See the [roles and permissions guide](docs/permissions.md) and [remaining activities](docs/CLOSEOUT_PLAN.md).

See [deployment](docs/runbooks/deploy.md), [launch readiness](docs/launch.md) and [progress](docs/PROGRESS.md).

For Codex and contributors, start with the [application map](docs/APP_MAP.md) and [implementation tracker](docs/WORK_TRACKER.md). Workspace owners can use the [activity tracker](docs/activity-tracker.md) to review changes.

See the [plan review](docs/plan-review.md) and [Rust desktop assessment](docs/rust-desktop-assessment.md) for acceptance gaps and the proposed Tauri migration.

# Application map

## Start here

Gather is a universal Expo/React Native app for events of all types. Tauri embeds the web export on Windows and macOS. Supabase provides authentication, PostgreSQL, storage and realtime. The same workspace UI serves web, iOS and Android.

| Area | Location | Responsibility |
| --- | --- | --- |
| Routes | `apps/client/app/` | Expo Router entry points and deep links |
| Workspace | `apps/client/src/Workspace.tsx` | Navigation, overview, live procession, attendance and dialogs |
| Management | `apps/client/src/management.tsx` | Guests, programme, team, checklist, budget, pledges and settings |
| Events | `apps/client/src/EventFeatures.tsx` | Event creation, registration, room QR and self/staff entry |
| Theme | `apps/client/src/Theme.tsx` | Persistent light and dark mode and shared controls |
| Administration | `apps/client/src/AdminConsole.tsx` | Site administrator directory and event moderation |
| Design | `apps/client/src/ui.tsx`, `DesignComponents.tsx`, `PublicLanding.tsx`, `DashboardCards.tsx` | Shared theme, photography, controls and dashboard cards |
| Reports | `apps/client/src/ReportsPanel.tsx`, `DashboardPreview.tsx` | Scoped reports, CSV export and clearly labelled sample workspace |
| Activity | `apps/client/src/ActivityTracker.tsx` | Owner activity history, filtering and pagination |
| Forms and scanning | `apps/client/src/flows.tsx`, `WebScanner.web.tsx` | Registration, QR, camera and code entry |
| Data access | `apps/client/src/api.ts`, `workspace-data.ts` | Supabase RPC, queries, local cache, outbox and realtime |
| Identity | `apps/client/src/auth.tsx`, `tauri.ts`, `challenge.tsx` | Sign-in, desktop callbacks and human verification |
| Shared rules | `packages/domain/src/index.ts` | Permissions, queue logic, types and formatting |
| Database | `supabase/migrations/` | Tables, RLS, RPC and activity triggers in migration order |
| Services | `supabase/functions/` | Notification delivery, cover scanning and challenge tickets |
| Desktop | `apps/tauri/src-tauri/`, `apps/desktop/` | Rust/Tauri shell and Electron fallback |
| Tests | `supabase/tests/`, `packages/domain/src/*.test.mjs`, `e2e/` | Embedded PostgreSQL, domain and browser journeys |

## Route map

| URL | Entry | Flow |
| --- | --- | --- |
| `/` | `app/index.tsx` | Home, sign-in, discovery and workspace navigation |
| `/login`, `/register` | `app/login.tsx`, `app/register.tsx` | Split-screen account access and creation |
| `/dashboard` | `app/dashboard.tsx` | Workspace home; `?preview=1` opens the sample dashboard |
| `/reports` | `app/reports.tsx` | Select an event, or use `?event=ID` for its report; `?preview=1` shows sample reports |
| `/admin` | `app/admin/index.tsx` | Site administration for authorized users |
| `/admin/reports` | `app/admin/reports.tsx` | Platform administrator reports |
| `/guest` | `app/guest.tsx` | Find an invitation and register with the event programme |
| `/join/:code` | `app/join/[code].tsx` | Resolve invitation and open the guest registration screen |
| `/edit/:w/:r` | `app/edit/[w]/[r].tsx` | Edit a procession registration with its receipt |
| `/display/:code` | `app/display/[code].tsx` | Projector view of the live queue |
| `/room/:token` | `app/room/[token].tsx` | Resolve room and self check in |
| `/auth/callback` | `app/auth/callback.tsx` | Complete authentication and recovery |
| `/captcha` | `app/captcha.tsx` | Browser challenge page |
| `/privacy`, `/terms`, `/design` | Corresponding files in `app/` | Information and design pages |

Workspace sections are state within `/`, including Overview, Procession, Guests, Rooms, Programme, Team, Checklist, Budget, Pledges, Reports, Settings, My tasks and Activity. Visibility follows role permissions. Join and room links can enter the workspace through dedicated routes.

## Data flows

| Flow | Main RPC or data | Implementation |
| --- | --- | --- |
| Create and join | `create_wedding`, `create_event`, `lookup_wedding`, `join_wedding`, `join_public` | Migrations 002, 003, 009 |
| Event categories | `create_event`, `weddings.event_type` | Migration 011, validated categories and existing-event backfill |
| Register for procession | `available_slots`, `register_slot`, `registration_receipt` | Migrations 002, 008 |
| Manage workspace | `manage`, `accept_invite` | Migration 003 |
| Live queue and attendance | `queue_action`, `check_in`, `projector`, `queue_events` | Migrations 002, 004 |
| Room entry | `register_event_guest`, `room_manage`, `room_staff_check_in`, `room_self_check_in` | Migration 009 |
| Reports | `workspace_report`, `platform_report`, `workspace_activity`, `platform_activity` | Migration 012; event owner and platform admin permissions |
| Activity history | `workspace_activity`, `audit`, `track_workspace_record` | Migration 010 and [tracker guide](activity-tracker.md) |
| Roles and tasks | `can`, `manage`, `assign_task`, `set_my_task_done`, `admin_directory` | Migration 013; event permissions and platform administration |
| Privacy and delivery | `account_export`, `delete_account`, `purge_guest_data`, notification worker | Migrations 003, 005, 006 |

The client uses public keys. SQL permission checks and RLS are the authority. Queue and attendance actions can enter a local outbox and sync when online. Room check-in requires a connection. See [architecture](architecture.md), [permissions](permissions.md) and [privacy](adr/003-privacy.md) for details.

## Verification and status

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db` and `npm run test:e2e` from the root. Browser tests use a simulated API. See [progress](PROGRESS.md), [plan review](plan-review.md) and [launch checklist](launch.md) and [closeout plan](CLOSEOUT_PLAN.md) for current evidence and outstanding acceptance work.

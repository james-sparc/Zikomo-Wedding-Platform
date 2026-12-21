# Implementation tracker

This is the quick status view for development. **Implemented** means source exists. **Verified locally** describes the available evidence. Hosted acceptance and launch work remain separate.

| Area | Status | Evidence or next step |
| --- | --- | --- |
| Universal client | Implemented | Expo web, iOS and Android; exports previously built |
| Desktop | Verified locally and in CI | Windows unsigned installer built; Windows and macOS Rust checks passed in CI. Native macOS packaging and signing remain open |
| Accounts and permissions | Implemented | Supabase auth, roles and RLS; hosted provider and role matrix pending |
| Weddings and events | Implemented | Creation, discovery, invitations, join and access requests |
| Guest registration | Implemented | Guest editing, CSV import, procession slots and receipt editing |
| Rooms and attendance | Verified locally | Database and simulated browser tests for QR registration and self check-in; real devices pending |
| Live procession | Implemented | Queue controls, projector, offline outbox and reconciliation; load testing pending |
| Planning | Implemented | Programme, team, checklist, budget and pledges |
| Notifications and privacy | Implemented | Delivery worker, account export/deletion and retention; real providers and scheduled jobs pending |
| Activity history | Implemented | Workspace and platform admin views, database triggers, filtering and pagination; local database tests |
| Codex navigation | Implemented | Root `AGENTS.md` and `docs/APP_MAP.md` |
| Design system and event categories | Implemented | Shared sage theme, responsive dashboard and landing, stored event type selection; browser and database tests |
| Release readiness | Open | Staging deployment, security and accessibility review, load test, signing and store submissions |

## Next acceptance work

1. Apply all migrations to staging and verify authentication, permissions, activity history and retention jobs.
2. Test QR scanning, self check-in and desktop authentication on physical devices.
3. Run the 500-guest queue and recovery tests, then verify notification delivery with configured providers.
4. Complete security, accessibility and translation reviews, sign installers and prepare store releases.

See [plan review](plan-review.md), [test plan](test-plan.md) and [launch checklist](launch.md) for detailed acceptance work.

Reference screen update — verified locally with desktop and mobile captures, simulated browser journeys and embedded PostgreSQL report permission checks. Hosted migration 012 and native device verification remain open.

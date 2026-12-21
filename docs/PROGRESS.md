# Build progress

## Gather update

The client now offers a persistent light and dark theme switch. Site administrators can manage platform accounts and event listings. Event owners can delegate planner, host, speaker, sponsor, bride, groom and attendee positions alongside existing operational roles. Team members can see and complete assigned tasks. Migration 013 adds the server-side permission checks and administration functions.

The web export includes a health endpoint and the deployment workflow checks web and database health when configured. The previous GitHub health run lacked a deployment URL. Hosted verification still requires a deployed environment and monitoring configuration.

See the [remaining activities and release plan](CLOSEOUT_PLAN.md) and [permission guide](permissions.md).

| Phase | Status | Evidence |
| --- | --- | --- |
| Foundation | Implemented | Expo workspace, migrations, seed and CI |
| Events and roles | Implemented | Creation, invitation, programme and permission functions |
| Guest experience | Implemented | Discovery, join, registration, guest import and access requests |
| Live control | Implemented | Queue actions, attendance, offline outbox and display |
| Planning | Implemented | Checklist, budget, pledges and notification worker |
| Hardening | Partial verification | Embedded PostgreSQL policy checks and browser tests |
| Launch | Requires environment | Signing, hosted providers, load testing and restore rehearsal |

The supplied ZIP did not contain the named SQL schema or HTML prototypes. The schema was derived from the SRS and master prompt. See the ADRs for the slot allocation and platform choices.

The remaining launch work requires configured services and platform credentials. Track it in the launch checklist and test plan. The source contains deployment and build workflows, but no hosted environment has been provisioned.

Web, iOS and Android JavaScript exports were generated successfully. An unsigned Windows installer and unpacked desktop build were produced in `apps/desktop/release`. Native signing and a hosted Supabase integration test remain pending. Local Supabase startup was blocked because Docker and Podman are unavailable in this environment.

The default desktop build now uses Tauri. A Windows NSIS installer was built successfully. General events, room QR codes and staff and self-check-in have database and simulated browser coverage. Native camera and sign-in testing, macOS packaging and hosted migration verification remain open.

The workspace activity page and database record tracking are implemented. See [the tracker guide](activity-tracker.md), [application map](APP_MAP.md) and [implementation tracker](WORK_TRACKER.md) for coverage and acceptance work.

The supplied design reference is adapted to the universal interface. Event creation now records a validated category, including conferences, meetings, workshops and weddings. See the [design guide](design/README.md).

Dedicated landing, login, registration, dashboard and report screens now follow the supplied reference. Event and platform report RPCs and CSV export are implemented. Browser and embedded PostgreSQL checks cover the new flows. Apply migrations 012 and 013 to hosted environments.

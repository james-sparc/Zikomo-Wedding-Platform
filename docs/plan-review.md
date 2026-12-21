# Plan review

This review compares the source with the master build prompt and SRS. Implementation means source exists. Acceptance requires evidence from the specified environment.

| Phase | Status | Evidence and outstanding acceptance |
| --- | --- | --- |
| Foundation | Implemented, partially verified | Expo workspace, migrations, seed, tokens, auth and CI exist. Clean setup with Docker and simulator remains to be verified. |
| Events and roles | Implemented, partially verified | Creation, programme, invitations and server permissions exist. Embedded PostgreSQL tests and simulated browser journeys passed. Complete the role-by-role UI and hosted RLS matrix. |
| Guest experience | Implemented, partially verified | Discovery, codes, registration, editing, imports and access requests exist. Browser tests cover selected journeys. Verify real QR scanning, invitation delivery and all critical journeys against staging. |
| Live control | Implemented, acceptance pending | Queue, check-in, projector, offline outbox and reconciliation exist. A simulated offline browser journey passed. The 500-guest, five-controller latency target and device chaos tests remain open. |
| Planning | Implemented, partially verified | Checklist, budget, pledges and notification worker exist. Verify role coverage and delivery templates in all four languages with real providers. |
| Hardening | Partial | Privacy, moderation, policies and scanning integrations exist. Complete independent security review, accessibility and translation review, performance measurement and provider tests. |
| Launch readiness | Open | Infrastructure and workflows exist. Staging and production, tested restore, operational alerts, signed native builds, store submissions and rollout are outstanding. |

The desktop migration now defaults to Tauri. General events, room creation, attendee QR registration, staff scans and self-check-in have been added. Embedded PostgreSQL tests and a simulated browser registration and room-entry journey passed. Native camera, authentication and offline verification remain open.

The Windows installer is unsigned. Web, iOS and Android JavaScript exports succeeded. Local Supabase could not start without Docker or Podman. Browser tests use a simulated API and embedded PostgreSQL tests do not establish hosted service compatibility. See [requirements coverage](requirements.md), [test plan](test-plan.md) and [launch checklist](launch.md).

The first dependency audit found eight high-severity findings. Electron was upgraded and patched transitive versions were pinned. The high-severity audit now passes with 31 moderate findings remaining. The Expo compatibility patches run during installation and must be reviewed when upgrading Expo. Review the remaining advisories before launch.

## Release 2 backlog

1. After Release 1 acceptance, prioritize seating charts, shareable RSVP and day-of timeline status.
2. Add a vendor directory and moderated guest photo sharing.
3. Evaluate licensed song playback and provider agreements.
4. Evaluate mobile-money and card payments for pledges, including settlement and compliance.
5. Add consent-based couple analytics and evaluate paid plans behind feature flags.

These items remain planned. Real gift processing and vendor advertising remain out of scope.

The reference screens and scoped reporting are implemented and verified locally. Hosted migrations 012 and 013 and native visual acceptance remain open.

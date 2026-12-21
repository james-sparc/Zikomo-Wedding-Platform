# Remaining activities and release plan

Implementation and local checks are tracked in [progress](PROGRESS.md) and the [plan review](plan-review.md). The following items remain before a production release. Owners are suggested responsibilities.

| Priority | Activity | Owner | Completion evidence |
| --- | --- | --- | --- |
| 1 | Provision staging and production PostgreSQL/Supabase and HTTPS web hosting | Infrastructure | Both environments respond over HTTPS and migrations through 013 are applied |
| 1 | Bootstrap the first site administrator and verify event roles and task assignment | Database and QA | Hosted tests cover owner, planner, attendee, delegated roles, administrator and cross-event denial |
| 1 | Configure GitHub health monitoring | Infrastructure | Set PUBLIC_WEB_URL and the PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY secrets; a manual health run passes against the deployed service |
| 1 | Configure authentication, redirect allowlists, CAPTCHA and trusted proxy settings | Infrastructure and QA | Email, phone, Google, Apple and recovery work in hosted web and installed apps |
| 1 | Configure email, SMS, push and image scanning providers | Infrastructure | Staging delivery, retries and rejected unsafe uploads are verified |
| 1 | Schedule notification and retention jobs | Infrastructure | Worker runs on schedule and expired guest data is purged as intended |
| 1 | Configure error monitoring, alert recipients and branch protection | Infrastructure | An alert reaches the on-call owner and required checks protect main |
| 1 | Review privacy, terms, retention and account deletion | Privacy and security | Counsel approves notices and data handling; export and deletion are tested |
| 1 | Complete independent security and dependency review | Security | RLS, QR bearer links, secrets and remaining advisories are reviewed and findings resolved or accepted |
| 2 | Run 500-guest and five-controller load tests | QA | Record p95 queue latency against the two-second target and fix regressions |
| 2 | Test offline reconciliation and conflicting changes | QA | Two controllers and an usher recover safely after disconnects |
| 2 | Review 3G performance, accessibility and translations | QA and design | Measure first meaningful screen; complete keyboard, screen reader and native-speaker reviews |
| 2 | Test QR scanning and self check-in on physical devices | QA | iOS, Android, Windows and macOS camera, permissions and duplicate scans pass |
| 2 | Verify desktop and mobile packaging | Release engineering | Signed Windows installers, notarized macOS builds, TestFlight and Android internal builds pass |
| 2 | Complete store disclosures and screenshots | Product and release | Store submission materials and privacy disclosures are approved |
| 2 | Rehearse backup restoration | Infrastructure | Restore a staging backup and verify records and recovery time |
| 2 | Agree support ownership and rollout | Product and operations | Runbook, escalation contacts and staged rollout schedule are approved |

## Sequence

1. Provision staging, apply migrations, configure authentication and bootstrap an administrator.
2. Deploy the web app and workers, configure monitoring and run the hosted permission and provider tests.
3. Run load, recovery, accessibility, translation and physical-device acceptance. Resolve failures and repeat affected tests.
4. Complete security and privacy sign-off, rehearse restoration and produce signed builds.
5. Approve support coverage, deploy production and monitor a staged rollout.

## Later product decisions

After launch acceptance, prioritize seating charts, shareable RSVP and day-of timeline status. Evaluate a vendor directory, moderated guest photos, licensed playback, mobile-money and card pledges, consent-based analytics and paid plans. Payment and licensing work needs provider and compliance decisions before implementation.

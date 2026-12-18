# Requirements coverage

| Requirements | Implementation |
| --- | --- |
| FR 1–3 | Supabase authentication, anonymous view and per wedding memberships |
| FR 4–10 | Creation wizard, settings, role invitations, join codes and programme editor |
| FR 11–14 | Public discovery, code lookup, private policies and moderation |
| FR 15–17 | Guest editor, CSV import and access requests |
| FR 18–19 | QR and name check in, attendance counts and undo |
| FR 20–21 | Public and member programme views, own registrations and notifications |
| FR 22–26 | Slot allocation, group details, duplicate song warning and token editing |
| FR 27–30 | Live queue controls, realtime invalidation and offline reconciliation |
| FR 31 | Projector display route |
| FR 32–33 | Notification inbox, reminder scheduling and delivery worker |

The source implements the listed flows. Hosted identity providers, delivery, scanner integration and native distribution require staging verification. The two second latency target and 500 guest capacity remain unverified.

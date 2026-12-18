# Security model

| Threat | Controls |
| --- | --- |
| Code scraping | Random codes, lookup throttling and private listing policies |
| Registration spam | Request throttling, consent, validation and unique slot index |
| Queue races | Wedding row lock, action identifiers and expected entry checks |
| Guest data exposure | RLS, permission checks and limited projector output |
| Account takeover | Supabase authentication, provider controls and session management |
| Harmful images | Size and signature checks, external malware scan before storage |
| Fake public listings | Reporting and a restricted moderation console |
| Offline conflicts | Persistent outbox, server reconciliation and explicit conflict review |

Configure CAPTCHA for public authentication, trusted proxy headers, TLS, provider secrets and monitoring before launch. Admin membership is provisioned by an operator in the `admins` table. Review privileged access and test backup restoration in staging.

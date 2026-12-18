# Permissions

Roles are assigned per wedding. The database `role_permissions` table controls mutations through `can`. Owners have all permissions for their own wedding.

| Role | Permissions |
| --- | --- |
| Couple | Wedding, team, programme, guests, attendance, queue, checklist, budget, pledges |
| MC | Queue and attendance |
| Protocol | Queue, attendance and checklist |
| Chair | Team, checklist, budget and pledges |
| Treasurer | Budget and pledges |
| Usher | Attendance |
| Vendor | Checklist |

Guests can read their own registrations and guest programme after joining. Anonymous visitors can see public programme items and use a valid code to view a private wedding's public information. Invitation only weddings require a linked guest record or approved access.

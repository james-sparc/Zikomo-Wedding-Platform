# Roles and permissions

Gather uses platform administrators and event-scoped memberships. Every signed-in member can create an event. The creator owns that event and can manage its settings and team. Attendees register for open events or request access to invitation-only events.

| Role | Scope and permissions |
| --- | --- |
| Site administrator | All events and platform administration, including granting administrator access and removing or restoring events |
| Event owner (stored as couple) | All permissions for their own event |
| Planner | Team, programme, guests, attendance, queue, checklist, budget and pledges for the assigned event |
| MC, host | Queue and attendance |
| Protocol | Queue, attendance and checklist |
| Chair | Team, checklist, budget and pledges |
| Treasurer | Budget and pledges |
| Usher | Attendance |
| Vendor | Checklist |
| Speaker, sponsor, bride, groom, attendee | Event position and assigned tasks, with no automatic management permissions |

Members may hold multiple event positions. Team managers can grant only roles whose permissions they already hold. An assigned team member can complete their own tasks. Event owners and administrators can assign additional operational roles where appropriate.

PostgreSQL RLS and permission checks in RPCs enforce access. The client uses the same permission mapping to show relevant controls. Platform administrator grants are audited and administrators cannot revoke their own access. A trusted database operator must bootstrap the first administrator by inserting the verified user's UUID into public.admins. Subsequent grants and revocations are available in Site administration.

Anonymous visitors can view public information and register for open events. Invitation-only events require an approved or linked guest record. Keep QR codes and invitation links private when appropriate.

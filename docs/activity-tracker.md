# Workspace activity tracker

Open a wedding or event and select **Activity**. Workspace owners and users with the wedding permission can view the history. Filter by actions or record changes, search action names, refresh, or load older pages.

Platform administrators can open **Profile → Platform activity** for a cross-workspace view. This view exposes workspace IDs, action names, sources and timestamps. Actor IDs and record details remain in the workspace view.

## What is recorded

- Existing workflow actions such as queue controls, management operations, invitations and room check-in.
- Database inserts, updates and deletions for workspaces, guests, registrations, attendance, rooms, team membership, invitations, access requests, programme, tasks, budgets, payments, pledges, reports and workspace notifications and delivery jobs.
- The timestamp, actor ID when available, action, record ID and names of changed fields. Room records also include the room ID. Anonymous and background work can have no actor.

Workflow actions and record changes can describe the same operation. Record changes provide the individual database changes, including changes made by background jobs. Free text, contacts, QR credentials, song links and financial values are excluded from new record-change entries. Existing action details remain available to authorized readers.

## Boundaries and retention

The tracker covers successful workspace database changes. Reads, failed requests, authentication events, account-only settings and device diagnostics are outside this workspace history. Use Supabase Auth and infrastructure logs for authentication and service investigations. Optional client analytics and error reporting are configured separately and require consent.

The existing scheduled guest-data purge also clears workspace audit history after the workspace retention window expires. Workspace deletion cascades to its history. Historical actions already stored remain available until purge; older record changes are not reconstructed. Configure and monitor the scheduled worker in the deployment environment.

## Implementation

Migration `202612180010_activity_tracker.sql` adds record triggers and the `workspace_activity` and `platform_activity` RPCs. The RPCs check permissions and return up to 50 rows ordered by timestamp and ID. Direct writes to the audit table and execution of the trigger helper are denied to clients. The interface is in `apps/client/src/ActivityTracker.tsx`.

Run `npm run test:db` for permission, privacy and pagination checks. Browser coverage uses a simulated API. Apply the migration to the target Supabase project before using the page.

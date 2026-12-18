# Architecture

```mermaid
flowchart LR
  Client[Expo web iOS Android] --> API[Supabase API and Auth]
  Desktop[Tauri Rust shell] --> Client
  Legacy[Electron fallback] --> Client
  API --> DB[(PostgreSQL with RLS)]
  DB --> RT[Realtime events]
  RT --> Client
  Client --> Local[Local cache and outbox]
  Local --> API
  Client --> Edge[Edge functions]
  Edge --> Storage[Scanned cover storage]
  Edge --> Providers[Email push SMS]
  Edge --> DB
```

The client uses the public Supabase key. PostgreSQL policies protect reads, and security definer functions validate mutations against wedding permissions. The server serializes queue changes by locking the wedding row. Every queued action has an idempotency key. Attendance uses the latest timestamp and the queue uses server order. Conflicts remain in the outbox for review.

The client caches the last wedding workspace per user and persists pending actions. Realtime events invalidate the workspace query, with polling as a fallback. A device must open a workspace online before using it offline. Local data is removed on sign out after pending actions sync.

The desktop shell serves the web export from a loopback address. The renderer has no Node integration and runs in a sandbox. The web display route polls a code protected projection of the current group.

## API

The generated PostgREST API exposes RLS protected reads and named RPC functions. The function definitions in `supabase/migrations` are the authoritative argument and return contracts.

| RPC | Purpose |
| --- | --- |
| `lookup_wedding`, `wedding_view`, `join_wedding`, `join_public` | Discover a wedding and request access |
| `create_wedding`, `wedding_code`, `manage` | Create and manage a wedding |
| `available_slots`, `register_slot`, `song_duplicate` | Reserve, edit and cancel a slot |
| `queue_action`, `check_in`, `projector` | Live control and attendance |
| `accept_invite`, `report_listing`, `moderate_report` | Invitations and moderation |
| `update_profile`, `account_export`, `delete_account` | Account and privacy |
| `health` | Database health probe |
| `create_event`, `register_event_guest` | Create general events and register open-event attendees |
| `room_manage`, `room_list`, `room_info` | Manage and resolve room QR codes |
| `room_staff_check_in`, `room_self_check_in` | Record room and event attendance |

See [permissions](permissions.md), [data dictionary](data.md) and [the security model](security/threat-model.md).

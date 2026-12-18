# Tauri desktop and room entry

## Decision

Use Tauri 2 as the default Windows and macOS shell. Retain the Electron build as a fallback while native authentication, camera and offline checks are completed. The shared Expo web export remains the desktop interface.

General events reuse the wedding workspace, membership and invitation model. The event type hides the gift procession controls. Each room has a random bearer token and each attendee has a personal QR token. Authorized staff scans record both room and event attendance. Attendees can use a room QR with their account or their saved anonymous registration token.

## Consequences

Room entry requires network access in this release. Repeated scans are idempotent. A copied QR can be used remotely, so operators should protect and deactivate compromised room codes. Anonymous attendees should save their personal QR securely.

Tauri uses the system webview. Verify camera permissions, external OAuth callbacks, persistent storage and offline queue behavior on Windows and macOS before retiring Electron. The native mobile apps continue to use Expo.

The web and desktop QR scanner decodes camera frames with a bundled library. It also accepts manually entered codes. Room entry still requires a connection to record attendance.

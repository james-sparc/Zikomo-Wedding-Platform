# Rust desktop assessment

Tauri 2 is a feasible replacement for the Electron shell on Windows and macOS. The existing Expo web export can remain the desktop interface. Tauri uses the system webview and a Rust core, which can reduce package size. Actual size and memory improvements need measurement on the target machines. [Tauri documentation](https://tauri.app/start/) describes the platform model.

Keep Expo for iOS and Android and the current web deployment. Tauri also supports mobile, but adopting it there would require a separate webview integration and device testing. The PostgreSQL and Supabase APIs can remain unchanged.

## Migration path

1. Prototype a Tauri shell alongside Electron using the existing static export. Configure asset routing for deep links and set a restrictive capability and content security policy.
2. Verify Supabase sessions, OAuth callbacks, external links, QR flows, offline storage, realtime and projector behavior in WebView2 and WKWebView. Check service worker compatibility and any origin-dependent storage behavior.
3. Replace loopback hosting and shell navigation with Tauri asset handling and narrowly scoped Rust commands only where needed. Keep secrets on the server.
4. Build and sign Windows and macOS installers in CI, including macOS notarization. Compare installer size, startup time, memory and offline behavior with Electron.
5. Retain Electron until the platform checks pass, then remove its dependencies and update the desktop runbooks.

The Tauri shell is now the default desktop build. Electron remains available as a fallback. The shell includes external authentication, deep-link handling and a restricted capability configuration. Native device verification and comparative performance measurements remain open. See [the decision record](adr/005-tauri-desktop-and-room-entry.md).

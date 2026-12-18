# Shared application and database

## Decision

Use Expo React Native with Expo Router and React Native Web. Package the web export using Electron for Windows and macOS. Use Supabase Auth, PostgreSQL, Realtime and Edge Functions.

## Reasons

The same components and domain code support all five platforms. PostgreSQL enforces permissions and slot reservations in transactions. Electron adds a desktop shell with a larger distribution size.

## Consequences

Native builds require platform tooling and signing credentials. Provider configuration and infrastructure remain environment specific.

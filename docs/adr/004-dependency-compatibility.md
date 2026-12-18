# Security updates for the Expo dependency tree

## Decision

Upgrade Electron and override vulnerable transitive packages identified by npm audit. A postinstall script adapts the current Expo Router query-string caller and Metro asset reader to the updated dependency APIs.

## Consequences

Node.js 22 is required. The overrides cross upstream dependency ranges, so web and native exports and browser tests must run when dependencies change. The patch script fails if the expected upstream code changes. Remove the patches and overrides when a compatible upstream Expo release resolves the advisories. Remaining moderate advisories require review before launch.

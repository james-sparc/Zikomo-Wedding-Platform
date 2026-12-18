# Test plan

Run the commands in the README for unit checks, migration checks, type checking, lint, web export and browser tests. The embedded database suite covers private visibility, unauthorized queue access, slot conflicts and anonymous edit protection.

For staging, exercise email and phone authentication, Google and Apple sign in, password recovery, role invitations, access approval, CSV imports, check in and undo, and account deletion. Test on physical iOS and Android devices and both desktop operating systems.

Run a 20 entry procession with two controllers. Disconnect an usher and an MC, make changes, reconnect, and review conflicts. Measure queue update latency across devices. Test 500 concurrent guests and five controllers with the load script in `scripts/load.js`. Check p95 against the two second target and measure first meaningful screen on a throttled 3G connection.

Review accessibility with keyboard navigation, VoiceOver and TalkBack. Check translated screens with native speakers. Verify notification delivery, retries, retention, moderation and scanned uploads against staging providers.

# Design system

The supplied `ui-ux-design-system.zip` is the visual reference. The universal client implements its sage palette, serif typography, photographic panels, sidebar, cards and charts with shared React Native components.

`ui.tsx` provides controls and theme tokens. `DesignComponents.tsx` provides the brand and photo treatment. `PublicLanding.tsx`, `auth.tsx`, `DashboardCards.tsx` and `ReportsPanel.tsx` implement the primary screens. Event-specific covers and neutral artwork remain available. Event wording and creation categories support weddings and other event types.

Open `/`, `/login`, `/register`, `/dashboard?preview=1` and `/reports?preview=1` and `/guest`. The preview uses sample data and does not modify a real event. Live reports require event owner or platform administrator access.

The guest screenshots use a simulated invitation. Desktop and mobile screenshots for these routes are in this directory. Regenerate them with `CAPTURE_UI_DESIGN=1 npm run test:e2e -- --grep "capture reference screens"` using the equivalent environment variable syntax in PowerShell. Browser tests use a simulated API. Native device and accessibility review remain part of release acceptance.

# Design system

The shared interface uses deep teal for stage surfaces, warm gold for accents, rose for live states, and paper for light surfaces. Fraunces provides display headings and Figtree provides interface text. Theme tokens and reusable controls live in `apps/client/src/ui.tsx`.

Open `/design` for the component library. The actual application provides the interactive flows for wedding creation, discovery, joining, registration, live control, attendance and planning. The projector route is `/display/:code`. The invitation route is `/join/:code`.

The desktop and phone captures in this directory show the guest overview and MC queue using the browser test data. Set `CAPTURE_DESIGN=1` when running the browser suite to regenerate them.

Additional captures cover overview, procession, guests, programme, team, checklist, budget, pledges and settings at widths of 1280 and 390 pixels. The creation wizard is captured in `create-wedding.png`. The browser suite uses simulated API data for these captures.

The layout changes from a sidebar on wide screens to scrollable navigation on phones. Buttons have large touch areas, text supports system scaling, and status labels accompany color. The interface supports light and dark themes. Test keyboard focus, screen readers, 200% text scaling, contrast and reduced motion on each target platform during release review.

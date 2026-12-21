# Design system

The supplied `ui-ux-design-system.zip` is the visual reference. Its Next.js components and CSS describe the sage palette, serif headings, compact cards, sidebar, top bar and mobile navigation. Extract it locally to inspect the reference. The application implements those patterns through shared React Native components so web, mobile and desktop use the same interface.

`apps/client/src/ui.tsx` contains the theme tokens and controls. `Workspace.tsx` provides the responsive navigation and dashboard. `PublicLanding.tsx` and `DesignArtwork.tsx` provide event-neutral landing and cover artwork. Uploaded covers remain supported. Fraunces provides headings and Figtree provides interface text. Light and dark themes are available.

Open `/design` for the component library. `landing-desktop.png`, `landing-mobile.png`, `event-overview-desktop.png` and `event-overview-mobile.png` show the updated design. The overview captures use the simulated conference test data. Other images in this directory are earlier design captures.

The desktop workspace uses a sidebar and top bar. Smaller screens use a bottom navigation bar and a More menu. Test keyboard focus, screen readers, text scaling, contrast and reduced motion on each target platform during release review.

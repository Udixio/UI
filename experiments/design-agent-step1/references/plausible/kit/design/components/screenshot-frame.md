# ScreenshotFrame (team-built)

A real capture of the Tamis dashboard, shown in the current theme.

## When to use
- The home hero, the dashboard section, the feature tours. Never as a mock-up of an unreleased feature.

## Structure
- A `<figure>` holding two `<img>` (light and dark) of the same capture; the one that does not match the theme is hidden with `dark:hidden` and `hidden dark:block`.
- A `<figcaption>` that names the data source and the period ("Les vraies statistiques de notre propre site, sur les 30 derniers jours, mises à jour en direct"), and a link to the live demo.
- On the home hero the whole figure may be wrapped in a link to the live demo: it is the second door to the demo, next to the tonal Button. The link takes its name from the visible image's `alt`, which ends with the purpose ("… Ouvrir la démo en direct."); the hidden theme variant is not exposed.
- Each image carries its `width` and `height` and a real `alt` describing what the capture shows ("Tableau de bord : 4 215 visiteurs sur 7 jours, sources, pages, appareils").

## Brand customisation
- A hairline border `border-outline-variant` and the container's corner radius; no browser chrome, no device mock-up, no tilted perspective, no shadow, no glow.
- First capture of a page loads eagerly with a set aspect ratio; later ones are `loading="lazy"`. The format is the lightest that keeps text sharp (AVIF or WebP with a fallback).
- Do not blur or crop the figures out of the capture; if data is sensitive the capture is of the public demo site.

## Keep
- The capture is real and recent, taken from the live demo's own site and never from a customer's; replace it when the dashboard changes.
- It stays readable at 390px wide: crop to the interesting region on mobile rather than shrinking the whole screen.

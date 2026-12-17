Tamis is an independent French web-analytics service: it shows a site owner the audience that matters, with no cookies and no personal data.

## Audience
- First: owners of professional sites (SMEs, marketing teams) who want clear numbers and no legal worry,
  often leaving the big free tool.
- Then: web agencies with dozens of sites, indie makers and bloggers, software publishers, public bodies
  and associations bound by GDPR, developers who read the code.
- They read French first (English comes within a year, so text must be free to grow), on a phone as
  often as on a desktop.

## Temperament
Direct, quiet, honest. It looks like the Tamis dashboard itself: few elements, large figures, a lot of
space, readable in five seconds. Warm in words, crisp in surfaces: the warmth comes from the voice and the
people, never from tinted backgrounds; firm rather than playful. Proof comes before
adjectives: a figure, a script weight, a link to the code. The tone is the one of the maintainers
talking to a customer, formal "vous" but friendly, never arrogant, never a joke at a competitor's
expense.

## Words
- French, "vous", short sentences, active verbs. Say what the product does, in the words a site owner
  uses (visiteurs, pages vues, sources, appareils).
- No marketing filler ("révolutionnez", "solution innovante", "boostez"), no fake urgency, no fear of
  fines as a sales lever.
- Name the big free tool when it helps, and compare only on facts: script weight, cookies, consent
  banner, simplicity.

## Rules that hold on every page
- One filled Button per screen section, and it is the trial. The demo is its neighbour, as a tonal
  Button of the same size. Equal choices side by side (plan cards) are tonal; the filled trial comes
  in the section after them.
- Every claim sits next to a concrete fact (a number, a weight, a date, a link). No sentence that would
  still be true for any other product.
- Headings are short sentences of at most twelve words; paragraphs stay within `max-w-prose`; one idea
  per section.
- Figures (prices, statistics, weights) use `tabular-nums`, a headline or title class, and always carry
  their unit and tax basis ("HT / mois").
- Surfaces: the page is `bg-surface`; sections alternate `bg-surface` and `bg-surface-container-low`;
  Cards are outlined with `border-outline-variant`, never shadowed.
- Colour roles are fixed: primary for actions and links only; figures stay in `text-on-surface`; tertiary
  (wheat) for at most one highlighted figure per data view; error only for errors. Never decorate with colour.
- The product's charts use the primary hue, so the dashboard captures and the page share one colour;
  the page never frames a capture in a different hue.
- Visuals are real captures of the product, shown in the current theme (light capture in light, dark
  capture in dark), and large type. No stock photo, no people at screens, no illustration.
- Light and dark are equals: every page is designed and checked in both, with the same contrast.
- Motion only confirms a state (hover, focus, press, a changed price). Nothing moves on scroll, on load
  or on its own, and a changed figure is replaced instantly, never counted up.
- Nothing intrudes: no pop-up, modal, cookie banner, chat bubble, carousel, countdown or autoplay.
- No third party in the page: no external script, embed, tracker, or font in production.
- Layout is one centred column of constant width (about `max-w-6xl`), and every section has the same
  generous vertical padding, so the page reads as a steady list of short chapters.
- Controls are at least 48px to touch, focus is always visible, links inside text are underlined, and no
  control has a fixed width that a longer French or English label would break.

## Why the theme looks like this
- Source colour deep teal-green `#00705E`: sober and trustworthy, and away from the blues and oranges of
  the big analytics suites.
- Variant Udixio: the library default; its adaptive contrast keeps every pair readable, where Vibrant or
  Expressive would shout over the figures.
- Contrast level 0.3, a notch above Material's baseline: figures and small print are read at a glance,
  often on a phone.
- Tertiary wheat (hue rotated 90 degrees from the source): the second hue, for a rare data highlight, never
  for actions or decoration.
- Neutral palette on the source hue at almost no chroma: light mode reads crisp near-white, dark mode a
  neutral slate, so the one action colour and the figures stand out.
- Typefaces: Public Sans (display and headline) is a plain neutral grotesque that stays out of the way;
  Source Sans 3 (everything else) is open source, highly legible and has tabular figures. Both are
  open-source files that production self-hosts.
- Display and headline in semibold with tight tracking: short firm sentences, never light and airy.

## Refused defaults
- Every button filled, or a row of three equal filled buttons.
- Elevated cards, drop shadows, glassy or gradient backgrounds.
- A hero with a stock photo or an abstract blob; a grid of icons in coloured circles as the only content
  of a benefit section.
- A "trusted by" wall of logos (there are none), a "most popular" badge or any social proof not provided
  by the team.
- A testimonial carousel: testimonials are static, each with name and role.
- Pulsing, bouncing or shaking calls to action; urgency wording; exclamation marks; emoji.
- Hiding a price behind "contact us" for self-service plans.
- The default Roboto stack and Material's default purple.

Index: design/components.md

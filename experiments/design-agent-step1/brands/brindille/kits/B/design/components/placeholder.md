# Placeholder (to build)

A generic component the team builds in `components/Placeholder.tsx`. It stands in for anything the client has not supplied: logo, photos, drawings, testimonials, press, figures, contact, legal links, team presentation.

## When to use

- Wherever a screen needs an asset we do not have. The brief forbids invented content.
- Not as a loading skeleton, and not for something that is optional and can simply be left out.

## Which variant

- A block (images, team photo): fixed ratio, centred label.
- A line (contact, legal links): the same marker inline in the text.

## How this brand customises it

- The text always starts with `[placeholder]` followed by what belongs there in French: "[placeholder] photo de l'équipe".
- Block: `bg-surface-container-high`, a dashed `border-outline` border, `text-body-large text-on-surface-variant`, a fixed ratio such as `aspect-[4/3]` so the layout does not jump when the real asset arrives.
- Clearly visible, never hidden or tiny, and never styled to look like real content.
- No motion.

## What it must keep

- The literal text `[placeholder]`, so it can be searched for and replaced.
- An accessible text equal to what is visible; no fake `alt` that describes an image that is not there.
- Never filled with an invented review, figure or stock image.
- Contrast of its text in light and in dark.

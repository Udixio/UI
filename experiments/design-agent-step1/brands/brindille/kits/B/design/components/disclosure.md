# Disclosure (to build)

A generic component the team builds in `components/Disclosure.tsx`. Udixio has no accordion yet, so we use the native `<details>` and `<summary>`.

## When to use

- The landing page's frequent questions: "Je ne connais pas le nom de ma plante, est-ce que ça marche ?"
- Any short, optional explanation that should not weigh on the screen.
- Not for steps the person must read, and not for navigation.

## Which variant

One look. Each question is its own Disclosure, so any number can be open at once.

## How this brand customises it

- The summary is `text-title-medium` in the neutral face, at least 48px high, with a chevron that turns when open.
- The answer is `text-body-large` in `text-on-surface-variant`, one to three sentences, in a single column.
- Surface: `bg-surface-container` with `rounded-lg` from the theme, `p-4`, `gap-2` between items.
- Keep the answer text in the page so it can be found and read without opening anything.
- Opening is instant or a very short fade; nothing bounces.

## What it must keep

- Native `<details>` keyboard behaviour (Enter or Space on the summary) and its accessible state.
- A visible focus ring on the summary.
- The whole summary row is the tap target.
- No nested interactive controls inside the summary.

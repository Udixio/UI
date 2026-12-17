# ProductDemo

Generic, built by the team. A live, scripted view of the product: a payment going through, a dashboard filling.

## When to use

- Whenever a claim is about the interface or a flow. Preferred to any image.

## Structure and hierarchy

- Built from real components (Card, ProgressIndicator, Chip, Badge, TextField) on a fixed canvas that mimics the product; not a video.
- A short sequence of three to five steps, each named in text; a visible "Rejouer" Button and a pause control.
- The final state is meaningful on its own (a confirmed payment, a filled dashboard).

## Brand customisation

- Steps use `@udixio/motion` sequences with default springs (`spring.default.spatial` for movement, `spring.default.effects` for fades); one rhythm across demos.
- Starts when it enters the view, runs once, never loops by itself.
- Under reduced motion: the final state, with the step list as text.

## Keep

- Fixed dimensions (no layout shift); content from the plan, with fictional but plausible data labelled as an example.
- Everything in it is real DOM text, readable by a screen reader.

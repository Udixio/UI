# ProgressIndicator

Udixio `ProgressIndicator` (beta). The state of a process: linear or circular, determinate or not.

## When to use

- A real wait: a form being sent, the payment demo moving through its steps.
- Not as decoration, and not for a wait under a second.

## Variants and hierarchy

- `linear-determinate` / `circular-determinate`: a known `value` (0 to 100).
- `linear-indeterminate` / `circular-indeterminate`: an unknown duration; `value` is ignored.

## Brand customisation

- `className` parts: `progressIndicator`, `activeIndicator`, `firstTrack`, `lastTrack`, `stop`; `transitionDuration` in ms; `minHeight` for the linear line.
- Colours from tokens (primary on the container track).

## Keep

- `role="progressbar"` with a required `aria-label`; the component does not infer a name.
- Indeterminate indicators freeze under reduced motion; keep a text status next to them.

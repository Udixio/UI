# Internal reduced-render resolution

A trigger's reduced rendering is a decision of the engine, not a public API: consumers apply the form the engine selects. A reduced fade
is never scaled by `--udx-motion-scale`, whatever the trigger and whether the fade is a default or an explicit `reduced` override:
under reduced motion the scale is 0, which would make the fade instant, so a reduced fade plays at scale 1. Other forms carry the normal
scaling policy. Invalid forms throw a `TypeError`.

`playMotion` in `src/play.ts` applies the decision.

## The four forms, and the defaults of the triggers

A reduced form is one of four words, or a keyframe that is shown at once (`ReducedForm` in `src/reduced-form.ts`):

- `fade` animates the opacity on the effects spring and sets the other fields at once. Under a driver it is `none`; under a state it animates the opacity of the held frame.
- `end` shows the last keyframe at once.
- `start` shows the first keyframe at once. Under a state it is `none`.
- `none` writes nothing.

Each built-in trigger has a default, which its `reduced` option overrides. `BUILT_IN_FACTS` in `src/built-in-triggers.ts` holds them:

| Trigger                     | Contract     | Default form |
| --------------------------- | ------------ | ------------ |
| `presence`                  | event        | `fade`       |
| `hover`                     | state        | `end`        |
| `press`                     | state        | `end`        |
| `scroll`                    | driver       | `none`       |
| `focus`                     | state        | `end`        |
| `state-<name>` (app states) | state        | `end`        |
| `change`                    | event        | `none`       |
| `in-view`                   | event        | `end`        |
| `pointer`                   | driver       | `none`       |
| `loop`                      | driver       | `none`       |
| `layout`                    | event, apart | `none`       |

A defined trigger takes the default of its contract: `none` for an event, `end` for a state and `none` for a driver (`DEFINED_TRIGGER_FACTS`).

# Reduced forms

A trigger's reduced form is chosen by the engine when its motion plays under a reduced cause (`reducedPlan` in `src/reduced-form.ts`), and the engine plays it: consumers apply nothing themselves. A `reduced` value that is neither one of the words below nor a keyframe is refused by `defineMotion` with a `TypeError` that lists the `/spec/reduced` issue; an inline spec with one is not played, and is reported in development. The old words `instant` and `static` are read as `end` and `none`.

## The four forms, and the defaults of the triggers

A reduced form is one of four words, or a keyframe that is shown at once (`ReducedForm` in `src/reduced-form.ts`):

- `fade` animates the opacity on the effects spring and sets the other fields at once. A `fade` of a play that repeats animates its opacity on the motion's own timing instead (see below). Under a driver it is `none`; under a state it animates the opacity of the held frame.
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

## The fade under the policy

Under the reduced policy (`<html data-motion-policy="reduce">`, or the system's request for it), a `fade` is not scaled and has no delay: it lasts the duration of `spring.default.effects`, whatever `--udx-motion-scale` computes to. The `0` that `motion.css` sets under the policy does not reach it, so an entry and an exit keep their change of opacity.

A `fade` of a play that repeats (`iterations` above 1, or `Infinity`) is the exception to the spring: its opacity keyframes repeat on the motion's own timing, with the same iterations and alternation, and the other fields are set at once to the frame the play ends on. A motion that names no opacity keeps its one fade.

Two other causes make `fade` `end`, which shows the end frame at once and animates nothing. `--udx-motion: none` on the element or on an ancestor is read first, under the policy too. An author's scale of 0, with the policy off, is the other. To have no animation under the policy, a motion sets `reduced: 'end'`, or its element sets `--udx-motion: none`.

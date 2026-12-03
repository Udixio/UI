# Internal reduced-render resolution

`src/reduced-render.ts` resolves a verb's reduced rendering from the manifest's
per-verb defaults, or from a validated explicit `reduced` override. It returns
whether the result is subject to `--udx-motion-scale`: a `fade` is never scaled,
whatever the verb and whether the fade is a default or an explicit override.
Other results carry the normal scaling policy. Invalid verbs and overrides throw
a `TypeError`.

This is an internal pure decision, not a public API or an animation. `playMotion`
(`src/play.ts`) applies it: a reduced fade plays at scale 1 because
`--udx-motion-scale` is 0 under reduced motion, which would otherwise make the
fade instant.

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

The list by verb in the README (Turning motion off, or reducing it) describes the legacy bindings, which keep their rules until step 5 of 8.

# presets.spec.ts (step 5c, Task 14)

Old file: `packages/motion/src/presets.spec.ts` · base `9b3f699f` (feat/anime) · carried 3 · carried by a task not yet written 7 · removed with 3 · finding 0 · total 13 · grep count at the base: 13 (the rows equal the grep count).

The ten presets of the model's §2.5 are Task 22's; the removed presets are §5.2 row 9.

The four pins of §2.5 that commit 20069432 deleted (rise, parallax, breathe, blink) are restored in presets.spec.ts with their values, and the loop timing constant with them (Task 27 review round). The branch added them after the base, so they have no row.

Outcomes: **carried** (a test of the new model asserts the same behaviour: file › title; "(written by Task 14)" marks a test this task wrote), **carried by Task N** (the task of this plan that writes it), **removed with** (the row of spec §5.2 it goes with, or of the plan's decisions).

| #   | Old test                                                                                            | Outcome            | New test (file › title), or the row it goes with                                                                                    |
| --- | --------------------------------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | defines reflow as a layout motion without keyframes                                                 | removed with       | §5.2 row 9 (the `reflow` preset)                                                                                                    |
| 2   | defines cascade as a staggered entry that rises and fades                                           | removed with       | §5.2 row 9 (the `cascade` preset)                                                                                                   |
| 3   | defines fade, slide, scale and press when the entry is imported                                     | carried by Task 22 | Task 22 (the ten presets, whose list holds `fade` with its two keyframes); `slide`, `scale` and `press` are removed with §5.2 row 9 |
| 4   | defines rise, parallax, rotate, breathe, blink and shake, each with its verb                        | removed with       | §5.2 row 4 (the verbs) and 9 (`rotate`)                                                                                             |
| 5   | defines spin as a verbless turn of one linear second, beside rotate                                 | carried by Task 22 | Task 22: the ten presets (`spin`, beside `rotate` which goes)                                                                       |
| 6   | defines trace as a verbless motion that draws from 0 to 1                                           | carried by Task 22 | Task 22: the ten presets (`trace`)                                                                                                  |
| 7   | shakes on a 400 ms linear curve, so its 6 px peaks are reached                                      | carried by Task 22 | Task 22: the ten presets (`shake`, one of the ten of Task 22's interface)                                                           |
| 8   | gives each loop preset no pause: the loop trigger holds it, not the definition                      | carried            | presets.spec.ts › gives each loop preset no pause: the loop trigger holds it, not the definition                                    |
| 9   | lists every preset in the registry of motion names, and only the presets, so that they autocomplete | carried by Task 22 | Task 22: the ten presets (the registry of names)                                                                                    |
| 10  | types a motion name as a registered name or as any string, so that untyped names keep working       | carried            | presets.spec.ts › types a motion name as a registered name or as any string, so that untyped names keep working                     |
| 11  | passes the full validator: ${ref.name} (exported as ${exported})                                    | carried by Task 22 | Task 22: the ten presets (preset validity)                                                                                          |
| 12  | is registered as defineMotion registers it: ${ref.name}                                             | carried by Task 22 | Task 22: the ten presets (preset validity)                                                                                          |
| 13  | refuses a second definition of a preset name with another spec, as a definition is refused          | carried            | presets.spec.ts › refuses a second definition of a preset name with another spec, as a definition is refused                        |

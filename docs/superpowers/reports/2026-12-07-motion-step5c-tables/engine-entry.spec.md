# engine-entry.spec.ts (step 5c, Task 14)

Old file: `packages/motion/src/engine-entry.spec.ts` · base `9b3f699f` (feat/anime) · carried 2 · carried by a task not yet written 0 · removed with 5 · finding 0 · total 7 · grep count at the base: 7 (the rows equal the grep count).

The entry `@udixio/motion/engine` goes (§5.2 row 12); the main entry's exports and the trigger registration stay.

Outcomes: **carried** (a test of the new model asserts the same behaviour: file › title; "(written by Task 14)" marks a test this task wrote), **carried by Task N** (the task of this plan that writes it), **removed with** (the row of spec §5.2 it goes with, or of the plan's decisions).

| #   | Old test                                                                                                                           | Outcome      | New test (file › title), or the row it goes with                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| 1   | exports the values of the engine modules, the same objects as the modules export                                                   | removed with | §5.2 row 12 (the entry `@udixio/motion/engine`)                                                                                  |
| 2   | a legacy play that starts before the engine entry is evaluated is listed in the registry at once, and the entry adds nothing to it | removed with | §5.2 row 12 (the entry), and 7 (the legacy play)                                                                                 |
| 3   | the main entry exports defineTrigger, resolveTrigger, onTriggerDefined, the trigger tables and readMotion                          | carried      | engine-entry.spec.ts › the main entry exports defineTrigger, resolveTrigger, onTriggerDefined, the trigger tables and readMotion |
| 4   | the engine entry re-exports the same objects as the main entry                                                                     | removed with | §5.2 row 12 (the entry `@udixio/motion/engine`)                                                                                  |
| 5   | exports its names, and not its functions: those are the axis-split entry's                                                         | removed with | §5.2 row 12 (the entry `@udixio/motion/engine`)                                                                                  |
| 6   | takes a name the model reserves for a built-in trigger, and refuses any other name                                                 | carried      | engine-entry.spec.ts › takes a name the model reserves for a built-in trigger, and refuses any other name                        |
| 7   | no entry exports the engine's lists                                                                                                | removed with | §5.2 row 12 (the entry `@udixio/motion/engine`)                                                                                  |

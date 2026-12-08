# sequence.spec.ts (step 5c, Task 24)

Old file: `packages/motion/src/sequence.spec.ts` · base `0f025bab` (feat/anime) · carried 17 · edited 0 · removed with 0 · finding 0 · total 17.

The step validation changes under the tests, not the tests: a step is a motion without a verb (`validateVerblessSpec`); the step's own words (`stagger`, `origin`, `reduced`) are checked against the manifest's domains, and `reduced: instant` is read as `end` for the motion. Every refusal these tests assert still comes out at the same path and code.

Outcomes: **carried** (the test is unchanged and asserts the same behaviour), **edited** (the test changed, see the note), **added** (written by this task).

| #   | Old test                                                                                           | Outcome | New test (file › title), or the row it goes with                                                                      |
| --- | -------------------------------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | returns a frozen reference that resolveSequence returns unchanged, with the appear verb by default | carried | sequence.spec.ts › returns a frozen reference that resolveSequence returns unchanged, with the appear verb by default |
| 2   | keeps the reveal verb                                                                              | carried | sequence.spec.ts › keeps the reveal verb                                                                              |
| 3   | accepts an at naming an earlier step, and each stagger token                                       | carried | sequence.spec.ts › accepts an at naming an earlier step, and each stagger token                                       |
| 4   | refuses an at naming a later step                                                                  | carried | sequence.spec.ts › refuses an at naming a later step                                                                  |
| 5   | refuses an at naming the step itself, or an unknown step                                           | carried | sequence.spec.ts › refuses an at naming the step itself, or an unknown step                                           |
| 6   | refuses an at that is neither a step name nor a stagger token                                      | carried | sequence.spec.ts › refuses an at that is neither a step name nor a stagger token                                      |
| 7   | refuses a step with invalid keyframes, and names the step in the path                              | carried | sequence.spec.ts › refuses a step with invalid keyframes, and names the step in the path                              |
| 8   | refuses a field a step does not take                                                               | carried | sequence.spec.ts › refuses a field a step does not take                                                               |
| 9   | refuses a field a step does not play: iterations, alternate, delay and timingBy, each at its path  | carried | sequence.spec.ts › refuses a field a step does not play: iterations, alternate, delay and timingBy, each at its path  |
| 10  | refuses a verb on a step, which is the sequence's                                                  | carried | sequence.spec.ts › refuses a verb on a step, which is the sequence's                                                  |
| 11  | accepts the six fields a step plays                                                                | carried | sequence.spec.ts › accepts the six fields a step plays                                                                |
| 12  | refuses a verb other than appear or reveal, and a sequence without steps                           | carried | sequence.spec.ts › refuses a verb other than appear or reveal, and a sequence without steps                           |
| 13  | refuses names that are not kebab-case or are reserved, for the sequence and for each step          | carried | sequence.spec.ts › refuses names that are not kebab-case or are reserved, for the sequence and for each step          |
| 14  | returns the same reference for an identical redefinition, and throws for a different spec          | carried | sequence.spec.ts › returns the same reference for an identical redefinition, and throws for a different spec          |
| 15  | compares a redefinition by structure, as a motion: object timings, keys in any order               | carried | sequence.spec.ts › compares a redefinition by structure, as a motion: object timings, keys in any order               |
| 16  | notifies listeners of each new definition until unsubscribed                                       | carried | sequence.spec.ts › notifies listeners of each new definition until unsubscribed                                       |
| 17  | refuses an invalid sequence in production as in development, and registers nothing                 | carried | sequence.spec.ts › refuses an invalid sequence in production as in development, and registers nothing                 |

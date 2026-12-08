# value.spec.ts (step 5c, Task 14)

Old file: `packages/motion/src/value.spec.ts` · base `9b3f699f` (feat/anime) · carried 27 · carried by a task not yet written 0 · removed with 0 · finding 0 · total 27 · grep count at the base: 27 (the rows equal the grep count).

`defineValue` stays: its tests are carried by themselves.

Outcomes: **carried** (a test of the new model asserts the same behaviour: file › title; "(written by Task 14)" marks a test this task wrote), **carried by Task N** (the task of this plan that writes it), **removed with** (the row of spec §5.2 it goes with, or of the plan's decisions).

| #   | Old test                                                                                     | Outcome | New test (file › title), or the row it goes with                                                             |
| --- | -------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------ |
| 1   | returns a frozen reference with the defaults filled in, which resolveValue returns unchanged | carried | value.spec.ts › returns a frozen reference with the defaults filled in, which resolveValue returns unchanged |
| 2   | rejects names that are not kebab-case                                                        | carried | value.spec.ts › rejects names that are not kebab-case                                                        |
| 3   | returns undefined for a name that is not defined                                             | carried | value.spec.ts › returns undefined for a name that is not defined                                             |
| 4   | requires a source of a known kind                                                            | carried | value.spec.ts › requires a source of a known kind                                                            |
| 5   | takes axis both for a pointer, which tracks both axes at once, and refuses it for a scroll   | carried | value.spec.ts › takes axis both for a pointer, which tracks both axes at once, and refuses it for a scroll   |
| 6   | takes a unit an angle, a length or a share is written in, and refuses another one            | carried | value.spec.ts › takes a unit an angle, a length or a share is written in, and refuses another one            |
| 7   | writes the unit in the canonical spec, after the axis, and leaves it out when there is none  | carried | value.spec.ts › writes the unit in the canonical spec, after the axis, and leaves it out when there is none  |
| 8   | refuses the removed time source                                                              | carried | value.spec.ts › refuses the removed time source                                                              |
| 9   | takes an axis for pointer and scroll only, from that source’s axes                           | carried | value.spec.ts › takes an axis for pointer and scroll only, from that source’s axes                           |
| 10  | validates range as two finite, different numbers, and allows it to run backwards             | carried | value.spec.ts › validates range as two finite, different numbers, and allows it to run backwards             |
| 11  | takes a spring or none for what follows a moving target                                      | carried | value.spec.ts › takes a spring or none for what follows a moving target                                      |
| 12  | agrees with the forms the manifest lists for a value                                         | carried | value.spec.ts › agrees with the forms the manifest lists for a value                                         |
| 13  | refuses unknown fields                                                                       | carried | value.spec.ts › refuses unknown fields                                                                       |
| 14  | returns the same reference for an identical redefinition, the defaults included              | carried | value.spec.ts › returns the same reference for an identical redefinition, the defaults included              |
| 15  | throws naming the value when it is redefined with a different spec                           | carried | value.spec.ts › throws naming the value when it is redefined with a different spec                           |
| 16  | keeps the registry on globalThis under the shared symbol                                     | carried | value.spec.ts › keeps the registry on globalThis under the shared symbol                                     |
| 17  | keeps values and motions apart, so that one name can be both                                 | carried | value.spec.ts › keeps values and motions apart, so that one name can be both                                 |
| 18  | notifies listeners for each new definition until unsubscribed                                | carried | value.spec.ts › notifies listeners for each new definition until unsubscribed                                |
| 19  | keeps the definition and calls the other listeners when a listener throws                    | carried | value.spec.ts › keeps the definition and calls the other listeners when a listener throws                    |
| 20  | refuses an invalid spec in production as in development, and still checks the name           | carried | value.spec.ts › refuses an invalid spec in production as in development, and still checks the name           |
| 21  | takes a format for state only                                                                | carried | value.spec.ts › takes a format for state only                                                                |
| 22  | refuses a format that is not one of the four, and a format that is not a string              | carried | value.spec.ts › refuses a format that is not one of the four, and a format that is not a string              |
| 23  | takes a currency with the currency format, and requires one with it                          | carried | value.spec.ts › takes a currency with the currency format, and requires one with it                          |
| 24  | refuses a currency that is not three capital letters                                         | carried | value.spec.ts › refuses a currency that is not three capital letters                                         |
| 25  | gives a formatted value the critically damped spring unless its spec names one               | carried | value.spec.ts › gives a formatted value the critically damped spring unless its spec names one               |
| 26  | returns a frozen copy in a fixed key order, without the fields a source does not take        | carried | value.spec.ts › returns a frozen copy in a fixed key order, without the fields a source does not take        |
| 27  | throws a TypeError naming every invalid path in development                                  | carried | value.spec.ts › throws a TypeError naming every invalid path in development                                  |

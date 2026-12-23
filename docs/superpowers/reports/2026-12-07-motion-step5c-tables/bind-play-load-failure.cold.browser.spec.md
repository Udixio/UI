# bind-play-load-failure.cold.browser.spec.ts: the 1 test (Task 10/35, step 5c)

Old file: `packages/motion/src/bind-play-load-failure.cold.browser.spec.ts`, base `2ee06c74` (`test/motion-5c-10-bind`). 1 test: carried 0, removed 1, finding 0.
Count check: `grep -cE "^\s*(it|test)(\.each)?\("` on the old file gives 1.

Outcomes: **carried** (a test of the new model asserts the same behaviour; the carrier is named as `file › title`), or carried by a task that is not written yet (named as `Task N`, with no test yet); **removed** (the behaviour goes with a row of spec §5.2, or with a decision of the orchestrator, which the row names); **finding** (none is left: the orchestrator decided each finding, see the decisions below). A row that has a carrier and a removed part takes the outcome of its distinctive claim, and the other part is named in the row.

| #   | Old test                                                                                                                  | Outcome | New test (file › title), or the row it goes with                                                                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | a presence whose --udx-motion names a split definition loads the text entry on its play, and the play reports the failure | removed | removed: spec §3.10 lines 629-630 (the text entry is requested at attach); the part that remains: attach-play-load-failure.cold.browser.spec.ts › a split presence whose text entry fails: the text is asked for at attach, the failure is reported once, and the element is shown whole |

## Findings

- **F-8.** Old bind-play-load 1 (the text is loaded on the play of a presence whose variable names a split motion): a split is no longer a motion field (`defineMotion` rejects `split`: unknown_field), and the attachment asks for the text entry at attach (the step 5 spec §3.10, lines 629-630; attach.ts lines 410 and 443). The carrier covers the report and the whole play. Options: (a) keep the attach-time request and add a §5.2 row for the request moved from the play to the attachment, which removes this test; (b) move the request to the first play.

## Decisions

The orchestrator ruled on the finding above (gate log): removed, spec §3.10 lines 629-630 (the text entry is requested at attach). The part that remains is tested (see the row).

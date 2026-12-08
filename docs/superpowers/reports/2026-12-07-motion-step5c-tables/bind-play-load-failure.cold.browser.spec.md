# bind-play-load-failure.cold.browser.spec.ts: the 1 test (Task 10/35, step 5c)

Old file: `packages/motion/src/bind-play-load-failure.cold.browser.spec.ts`, base `2ee06c74` (`test/motion-5c-10-bind`). 1 test: carried 0, removed 0, finding 1.
Count check: `grep -cE "^\s*(it|test)(\.each)?\("` on the old file gives 1.

Outcomes: **carried** (a test of the new model asserts the same behaviour; the carrier is named as `file › title`); **removed** (the behaviour goes with a row of spec §5.2, named by its number); **finding** (neither: the row is for the maintainer's ruling, see the findings below). A row that has a carrier and a removed part takes the outcome of its distinctive claim, and the other part is named in the row.

| #   | Old test                                                                                                                  | Outcome     | New test (file › title), or the row it goes with                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | a presence whose --udx-motion names a split definition loads the text entry on its play, and the play reports the failure | finding F-8 | F-8, below; the part that is carried: attach-play-load-failure.cold.browser.spec.ts › a split presence whose text entry fails: the text is asked for at attach, the failure is reported once, and the element is shown whole |

## Findings

- **F-8.** Old bind-play-load 1 (the text is loaded on the play of a presence whose variable names a split motion): a split is no longer a motion field (`defineMotion` rejects `split`: unknown_field), and the attachment asks for the text entry at attach (the step 5 spec §3.10, lines 629-630; attach.ts lines 410 and 443). The carrier covers the report and the whole play. Options: (a) keep the attach-time request and add a §5.2 row for the request moved from the play to the attachment, which removes this test; (b) move the request to the first play.

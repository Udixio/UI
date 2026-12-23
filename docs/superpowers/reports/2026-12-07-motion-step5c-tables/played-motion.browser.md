# played-motion.browser.spec.ts: the tests removed (Task 25/35, step 5c)

Old file: `packages/motion/src/played-motion.browser.spec.ts`, base `ca4f1491`. Only the test Task 25 removes is listed; the file's other tests stay.

Outcomes as in `named-motion.browser.spec.md`. §5.2 rows, as numbered in the table of `docs/superpowers/specs/2026-12-03-motion-step5-design.md`: 10 `--udx-motion: <name>` read by a legacy binding.

| #   | Old test                                  | Outcome | New test (file › title), or the row it goes with                                                                                       |
| --- | ----------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | a legacy binding still reads --udx-motion | removed | §5.2 row 10: `--udx-motion` takes `none` only; a name goes through `--udx-motion-enter`, `-exit` and the trigger variables (this file) |

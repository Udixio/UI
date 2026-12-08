# split-cold.browser.spec.md (step 5c, Task 13)

Old file: `packages/motion/src/split-cold.browser.spec.ts` · base `9b3f699f` (feat/anime) · carried 2 (one with a finding) · removed with 0 · finding 0 · open 0 · total 2 (grep count at the base: 2)

Cold file: `packages/motion/src/target-split-cold.cold.browser.spec.ts`. The old file held the text entry's load pending with a gate (`vi.mock`); the network helpers of the new model (`watchLoads`) can fail a load or let it through, not hold it pending. So the first test has the load fail, and the second one waits for the cooldown and lets the load through. This is a change of set-up, reported here, not a change of claim.

| # | Old test | Outcome | New test (file › title), or the row it goes with |
| --- | --- | --- | --- |
| 1 | an exit requested while the text loads plays the element whole, at once, and is not held back by the load | carried | target-split-cold.cold.browser.spec.ts › an exit requested while the text entry is cold plays the element whole, at once, and is not held back by the load. Finding F-split-cold-1: "finding: the hold of an entry on a cold text runs no animation" (the hold is a WAAPI animation in this model; the old test read none) |
| 2 | an entry requested while the text loads holds the first frame, then plays split once the module is loaded | carried | target-split-cold.cold.browser.spec.ts › an entry requested while the text entry is cold holds the first frame until the module loads, then plays split |

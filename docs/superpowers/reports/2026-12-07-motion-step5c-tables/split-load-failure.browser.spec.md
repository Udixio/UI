# split-load-failure.browser.spec.md (step 5c, Task 13)

Old file: `packages/motion/src/split-load-failure.browser.spec.ts` · base `9b3f699f` (feat/anime) · carried 1 · removed with 0 · finding 0 · open 0 · total 1 (grep count at the base: 1)

The failure is the network's (`watchLoads`), not a mocked loader: the old file mocked `feature-loader.js`.

| #   | Old test                                                                             | Outcome | New test (file › title), or the row it goes with                                                                                     |
| --- | ------------------------------------------------------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | an entry whose text module fails to load plays the element whole, and makes no split | carried | target-split-load-failure.cold.browser.spec.ts › an entry whose text entry fails to load plays the element whole, and makes no split |

# play.spec.ts (step 5c, Task 12)

Old file: `packages/motion/src/play.spec.ts` · base `e48f5331` (feat/anime) · carried 4 · removed with 0 · finding 0 · total 4 (grep count at the base: 4)

| #   | Old test                                                                                          | Outcome | New test (file › title), or the row it goes with                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | the frame writers of x and y › writes a string length as written, so that -50% stays a percentage | carried | channel-split.browser.spec.ts › A4: each axis has its own value at each read: a hover on scaleX and a press on scaleY, and a rest of translate -50% 0 kept on x under a hover on y |
| 2   | the frame writers of x and y › writes a number in px beside a string length                       | carried | player.browser.spec.ts › a string x beside a number y is written as written: -50% stays a percentage and 8px stays px (written in this task)                                       |
| 3   | the frame writers of x and y › releases x and y at rest when each is a zero length, in any unit   | carried | animate.browser.spec.ts › releases a play that ends on rest, and one that ends away from rest jumps to rest, reported once in development                                          |
| 4   | the frame writers of x and y › keeps translate inline while x is not a zero length                | carried | animate.browser.spec.ts › releases a play that ends on rest, and one that ends away from rest jumps to rest, reported once in development (the kept x of the second case)          |

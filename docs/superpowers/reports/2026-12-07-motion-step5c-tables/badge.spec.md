# badge.spec.ts (step 5c, Task 21)

Old file: `packages/core/src/lib/dom/badge.spec.ts` · base `a0aa881f` (feat/anime) · carried 14 · carried by a task not yet written 0 · removed with 0 · finding 0 · total 14 · grep count at the base: 14 (the rows equal the grep count).

Outcomes: **carried** (a test of the new model asserts the same behaviour: file › title). The titles are the same; the expectations are the same, with two additions: a `getBinding(element, 'presence')` assertion of the presence's state in the transition tests, and one new test, "a badge shown, hidden and shown again before the exit ends is visible at the end" (written by Task 21, no old row). The scale assertion of "scales and fades the badge out" reads each axis of `scale`: the engine writes `0 0`, the old writing `0`, the same scale of 0.

| #   | Old test | Outcome | New test (file › title), or the row it goes with |
| --- | -------- | ------- | ------------------------------------------------ |
| 1 | badge anchor controller › appends the badge into the host and makes it the containing block | carried | badge.spec.ts › appends the badge into the host and makes it the containing block |
| 2 | badge anchor controller › walks through display: contents hosts to the first box | carried | badge.spec.ts › walks through display: contents hosts to the first box |
| 3 | badge anchor controller › leaves a box the consumer already positioned alone | carried | badge.spec.ts › leaves a box the consumer already positioned alone |
| 4 | badge anchor controller › puts the badge back after the box re-rendered its content | carried | badge.spec.ts › puts the badge back after the box re-rendered its content |
| 5 | badge anchor controller › moves to the new box when the host resolves to a different one | carried | badge.spec.ts › moves to the new box when the host resolves to a different one |
| 6 | badge anchor controller › keeps the container classes on the box, and takes them back on destroy | carried | badge.spec.ts › keeps the container classes on the box, and takes them back on destroy |
| 7 | badge anchor controller › removes the badge and restores the box on destroy | carried | badge.spec.ts › removes the badge and restores the box on destroy |
| 8 | badge transition controller › shows the badge: visibility cleared, then scaled and faded in to its end state | carried | badge.spec.ts › shows the badge: visibility cleared, then scaled and faded in to its end state |
| 9 | badge transition controller › scales and fades the badge out, and takes it out of painting once the exit has finished | carried | badge.spec.ts › scales and fades the badge out, and takes it out of painting once the exit has finished |
| 10 | badge transition controller › applies the end state at once when instant, without waiting for the exit | carried | badge.spec.ts › applies the end state at once when instant, without waiting for the exit |
| 11 | badge transition controller › jumps to the end state when the user prefers reduced motion | carried | badge.spec.ts › jumps to the end state when the user prefers reduced motion |
| 12 | badge transition controller › ends visible when shown again before the hide has finished | carried | badge.spec.ts › ends visible when shown again before the hide has finished |
| 13 | badge transition controller › releases the badge on destroy, and a pending hide no longer hides it | carried | badge.spec.ts › releases the badge on destroy, and a pending hide no longer hides it |
| 14 | badge motion source › does not import anime.js | carried | badge.spec.ts › does not import anime.js |

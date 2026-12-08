# motion.reserved.integration.spec.ts (step 5c, Task 19)

Old file: `packages/ui-angular/src/lib/motion/motion.reserved.integration.spec.ts` · base `83d4bccb` (feat/anime) · carried 2 · carried by Task 28 2 · removed with 9 · finding 0 · total 13 · grep count at the base: 13 (the rows equal the grep count).

The file was not in any Task 16 table: this table is written by Task 19, as the orchestrator's gate decision (2) asks. It covers the reservation of a presence by a component (step B), the presence mark the server wrote (removed with the old mark) and the host with no box to give (step E).

Outcomes: **carried** (a test of the new model asserts the same behaviour: file › title; "(written by Task 19)" marks a test this task wrote), **carried by Task 28** (the task of this plan that writes it), **removed with** (the row of spec §5.2 or §4.2 it goes with), **finding** (neither: stop and report).

| #   | Old test | Outcome | New test (file › title), or the row it goes with |
| --- | --- | --- | --- |
| 1 | udx-snackbar: a presence on it is ignored, the host carries no presence, development names Snackbar; an emphasis binds | carried by Task 28 | motion.reserved.integration.spec.ts › a Udixio component holds the kinds it animates (step B) › udx-snackbar: a presence on it is refused whole, and development names Snackbar (it.skip, Task 28 N1); the emphasis part is removed with §5.2 row 1 (`verb: 'emphasize'`, `getMotion`) |
| 2 | udx-side-sheet (standard): a presence on its panel is ignored, and development names SideSheet | carried by Task 28 | motion.reserved.integration.spec.ts › a Udixio component holds the kinds it animates (step B) › udx-side-sheet (standard): a presence on it is refused whole, and development names SideSheet (it.skip, Task 28 N1); the layout-owner part is removed with §5.2 row 1 (`getMotion`, `kind`) |
| 3 | Menu: the surface of an open udx-context-menu holds its presence, and a presence bound on it is ignored | carried | motion.reserved.integration.spec.ts › a Udixio component holds the kinds it animates (step B) › Menu: the surface of an open udx-context-menu holds its presence, and a presence attached on it is refused (written by Task 19); its owner assertion is removed with §5.2 row 1 (`getMotion`) |
| 4 | goes from a udx-snackbar whose presence the Snackbar holds (server mark) | removed with | §5.2, the old mark row (`data-motion-presence` holding `present`); §4.2: the server writes `data-motion-phase` only |
| 5 | goes from a host with no box to give, whatever its list holds (server mark) | removed with | §5.2, the old mark row; §4.2 as row 4 |
| 6 | stays on an element whose presence binds, which takes it settled (server mark) | removed with | §5.2, the old mark row; `settled` is replaced by `presence: { …, enterOnAttach: false }` (§5.2 row 3) |
| 7 | waits while a name of the list waits for its definition, and stays once it defines a presence | removed with | §5.2 row 3 (the `udxMotion` source and its name list) and the old mark row |
| 8 | goes once the name it waited for defines no presence | removed with | §5.2 row 3 and the old mark row |
| 9 | stops waiting once the directive is released: a later definition leaves the mark alone | removed with | §5.2 row 3 and the old mark row |
| 10 | marks a host whose list holds a presence, and one whose name is not defined yet (MutationObserver on the server render) | removed with | §5.2, the old mark row; §4.2: the server writes `data-motion-phase` only |
| 11 | writes no mark on a host whose list holds no presence, nor on a host with no box to give | removed with | §5.2, the old mark row; §4.2 as row 10 |
| 12 | still marks a udx-snackbar: the Snackbar reserves its presence in the browser, which removes the mark | removed with | §5.2, the old mark row; §4.2 as row 10 |
| 13 | a modal udx-side-sheet, udx-anchor-positioner and udx-context-menu are marked none, bind nothing, and say so | carried | motion.reserved.integration.spec.ts › a Udixio host with no box to give (step E) › a modal udx-side-sheet, udx-anchor-positioner and udx-context-menu are marked none, bind nothing, and say so (written by Task 19; the probe is `getBinding`, not `getMotions`) |

## Coexistence tests of motion.parity.integration.spec.ts

Not a Task 16 table file: the parity spec is the adapter's shared spec. These two tests of the old writing were removed in the same task, and are named here so the count is complete.

| Old test | Outcome | Reason |
| --- | --- | --- |
| the old and the new writing on one element: the leave waits for both, and a presence given both ways is the new one | removed with | spec §4.1: both writings live until 5c, and the coexistence ends with the old writing (§5.2 row 3) |
| udxMotion alone binds as before and attaches nothing | removed with | §5.2 row 3 (`udxMotion` as a source); carried by motion.parity.integration.spec.ts › Motion has no source, settled, paused or top restoreFocus input › an udxMotion attribute alone instantiates no Motion directive (written by Task 19) |

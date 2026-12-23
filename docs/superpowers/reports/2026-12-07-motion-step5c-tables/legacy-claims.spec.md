# legacy-claims.spec.ts (step 5c, Task 14)

Old file: `packages/motion/src/legacy-claims.spec.ts` · base `9b3f699f` (feat/anime) · carried 0 · carried by a task not yet written 0 · removed with 8 · finding 0 · total 8 · grep count at the base: 8 (the rows equal the grep count).

The whole file tests `legacy-claims.ts`, which goes.

Outcomes: **carried** (a test of the new model asserts the same behaviour: file › title; "(written by Task 14)" marks a test this task wrote), **carried by Task N** (the task of this plan that writes it), **removed with** (the row of spec §5.2 it goes with, or of the plan's decisions).

| #   | Old test                                                                                                                               | Outcome      | New test (file › title), or the row it goes with |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------ |
| 1   | a claim made before any adoption returns a release, and is listed in the registry at its call                                          | removed with | §5.2 row 7 (`legacy-claims.ts`)                  |
| 2   | a claim made after an adoption is taken by it at its call, in the order they were made, with its verb, properties, name and animations | removed with | §5.2 row 7 (`legacy-claims.ts`)                  |
| 3   | a claim released before any adoption leaves no claim in the registry, and the adoption takes nothing                                   | removed with | §5.2 row 7 (`legacy-claims.ts`)                  |
| 4   | a claim whose handle finished before any adoption is ended in the registry, and the adoption takes nothing                             | removed with | §5.2 row 7 (`legacy-claims.ts`)                  |
| 5   | a claim made after the adoption is claimed at once                                                                                     | removed with | §5.2 row 7 (`legacy-claims.ts`)                  |
| 6   | the release of an adopted claim calls the registry release once, also when it is called twice or the handle finishes after it          | removed with | §5.2 row 7 (`legacy-claims.ts`)                  |
| 7   | a claimer that throws reaches the caller of its claim, and the claims after it are still made                                          | removed with | §5.2 row 7 (`legacy-claims.ts`)                  |
| 8   | a second adoption replaces nothing: the claims that follow keep the first claimer                                                      | removed with | §5.2 row 7 (`legacy-claims.ts`)                  |

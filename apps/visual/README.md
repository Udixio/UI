# Visual tests

Photographs every component example of the documentation (`apps/doc/src/examples`) and compares it with a reference image: at rest in light, dark and right-to-left, and in the states of `tests/states.ts` (hover, focus, pressed, open menu, open dialog…).

The three frameworks are compared with **the same images**, written by React, the reference adapter. So a test fails when a component changes, and when Angular or Svelte stops looking like React.

```bash
npx nx run visual:test-visual                 # compare
npx nx run visual:test-visual -- -g dialog    # only the examples whose name has "dialog"
npx nx run visual:references                  # write the images that changed
```

After a failure, `pnpm exec playwright show-report report` (in `apps/visual`) shows the expected image, the one obtained and their difference. In CI, the same report is the `visual-report` artifact of the run.

## When a test fails

- **The change is not wanted**: it is a regression, fix it.
- **The change is wanted**: run `references`, look at each image that changed, and commit them with the change. The reviewer sees them in the pull request.

## Add a test

- **An example**: nothing to do. A new example of the documentation, in its three frameworks, is photographed; run `references` for its first images.
- **A state**: add it to `tests/states.ts` with the interaction that leads to it.

The motion examples (`motion-*`) are left out: what they show is a movement, tested in `packages/motion` and `apps/doc`.

## Known differences

`tests/known-differences.ts` lists the examples where Angular or Svelte does not look like React yet, with the reason. Each has its own images, so it is still protected. When the defect is fixed, run `references`: a test then asks to remove the entry and its images.

## Why the images are stable

The page has its own clock and date, the animations are reduced and finished before the photo, the pictures of the network are replaced, and the browser draws the text and the edges the same way on every Linux machine. The images are only valid on Linux, with the Chromium of the Playwright version in `package.json`: moving to another version can require writing them again. `VISUAL_CHROMIUM` names another Chromium executable: use one of the same version, such as the headless shell of Chrome for Testing.

The text is drawn with the fonts of the app only, because the fonts of the system differ from one machine to another. An example with characters that none of them has fails: add a font to `src/main.ts` and `theme.config.ts`.

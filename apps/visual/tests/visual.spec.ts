import { test, useDarkTheme } from './gallery';
import { differsFromReact } from './references';
import { scenes } from './scenes';
import { states } from './states';

// The shared images are written by React: another framework writes only the ones it has of its own.
const writesNothing = (
  framework: Parameters<typeof differsFromReact>[0],
  scene: string,
) =>
  test.info().config.updateSnapshots !== 'none' &&
  framework !== 'react' &&
  !differsFromReact(framework, scene);

for (const scene of scenes) {
  test.describe(scene, () => {
    test.beforeEach(({ framework }) => {
      test.skip(writesNothing(framework, scene), 'React writes this image');
    });

    test('at rest', async ({ gallery, page }) => {
      await gallery.open(scene);
      await gallery.matches(scene, 'light');
      await useDarkTheme(page);
      await gallery.matches(scene, 'dark');
    });

    test('right to left', async ({ gallery }) => {
      await gallery.open(scene, { dir: 'rtl' });
      await gallery.matches(scene, 'rtl');
    });

    for (const { name, reach } of states.filter(
      (state) => state.scene === scene,
    )) {
      test(name, async ({ gallery, page }) => {
        await gallery.open(scene);
        await reach(page);
        await gallery.settle();
        await gallery.matches(scene, name);
        await useDarkTheme(page);
        await gallery.matches(scene, `${name}-dark`);
      });
    }
  });
}

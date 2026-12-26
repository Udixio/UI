// What a preview says an element takes from the theme (src/lib/theme-keys.ts, theme-fonts.ts): the part that needs no page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FontPlugin, loader } from '@udixio/theme';
import { fontRoleOf } from '../src/lib/theme-fonts.ts';
import { fontRoleOfClasses, paintedRolesOf } from '../src/lib/theme-keys.ts';
import { roleGroupsOf } from '../src/lib/theme-roles.ts';

const roles = roleGroupsOf([{ name: 'deepSea' }]).flatMap(
  (group) => group.roles,
);
const painted = (classes) => paintedRolesOf(classes.split(' '), roles);

test('the classes of an element name its roles as the configuration does', () => {
  assert.deepEqual(
    painted(
      'flex bg-surface-container-high text-on-surface border-outline-variant fill-primary bg-deep-sea-container',
    ),
    [
      {
        role: 'surfaceContainerHigh',
        when: 'always',
        property: 'background-color',
      },
      { role: 'onSurface', when: 'always', property: 'color' },
      { role: 'outlineVariant', when: 'always', property: 'border-top-color' },
      { role: 'primary', when: 'always', property: 'fill' },
      {
        role: 'deepSeaContainer',
        when: 'always',
        property: 'background-color',
      },
    ],
  );
});

test('a class behind a variant says when it applies', () => {
  assert.deepEqual(
    painted(
      'group-hover:bg-primary-container group-has-[:checked]/box:border-primary',
    ).map(({ role, when }) => [role, when]),
    [
      ['primaryContainer', 'interaction'],
      ['primary', 'state'],
    ],
  );
});

test('a class that only looks like a role is none', () => {
  assert.deepEqual(
    painted(
      'text-nowrap text-body-large bg-transparent text-primary-ish bg-[inherit] rounded-primary',
    ),
    [],
  );
});

test('each text style has the font the engine gives it', async () => {
  const theme = await loader({
    sourceColor: '#0066ff',
    plugins: [new FontPlugin({})],
  });
  const { fontStyles } = theme.plugins
    .getPlugin(FontPlugin)
    .getInstance()
    .getFonts();
  for (const [scale, sizes] of Object.entries(fontStyles)) {
    for (const [size, { fontFamily }] of Object.entries(sizes))
      assert.equal(fontRoleOf(`${scale}-${size}`), fontFamily, scale + size);
  }
  assert.equal(
    fontRoleOfClasses(['mt-1', 'text-display-medium']),
    'expressive',
  );
  assert.equal(fontRoleOfClasses(['mt-1', 'text-primary']), undefined);
});

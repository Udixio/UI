// What a preview says an element takes from the theme (src/lib/theme-keys.ts): the part that needs no page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paintedRolesOf, textStyleOf } from '../src/lib/theme-keys.ts';
import { readableName, roleGroupsOf } from '../src/lib/theme-roles.ts';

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
        property: 'background-color',
      },
      { role: 'onSurface', property: 'color' },
      { role: 'outlineVariant', property: 'border-top-color' },
      { role: 'primary', property: 'fill' },
      {
        role: 'deepSeaContainer',
        property: 'background-color',
      },
    ],
  );
});

test('a class behind a variant may paint too', () => {
  assert.deepEqual(
    painted(
      'group-hover:bg-primary-container group-has-[:checked]/box:border-primary',
    ).map(({ role }) => role),
    ['primaryContainer', 'primary'],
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

test('a text style is read as the theme names it', () => {
  assert.equal(textStyleOf(['mt-1', 'text-display-medium']), 'display-medium');
  assert.equal(textStyleOf(['text-primary', 'text-nowrap']), undefined);
});

test('a name of the theme or of a component is written as people read it', () => {
  assert.deepEqual(
    ['primary', 'onPrimaryContainer', 'headline-large', 'IconButton'].map(
      readableName,
    ),
    ['Primary', 'On primary container', 'Headline large', 'Icon button'],
  );
});

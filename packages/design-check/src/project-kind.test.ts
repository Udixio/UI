import { describe, expect, it } from 'vitest';
import { detectProject } from './project-kind';

describe('detectProject', () => {
  it('reads the framework, the build tool and the udixio packages from the dependencies of both kinds', () => {
    expect(
      detectProject({
        dependencies: {
          react: '19',
          '@udixio/theme': '5',
          '@udixio/ui-react': '5',
          '@udixio/motion': '1',
        },
        devDependencies: {
          vite: '8',
          tailwindcss: '4',
          '@mui/material': '7',
          gsap: '3',
        },
      }),
    ).toEqual({
      framework: 'react',
      vite: true,
      tailwind: true,
      theme: true,
      motion: true,
      uiAdapters: ['@udixio/ui-react'],
      otherUi: ['@mui/material'],
      otherAnimation: ['gsap'],
    });
  });

  it('takes Angular or Svelte before React, which a tool in the project can bring', () => {
    expect(
      detectProject({ dependencies: { react: '19', '@angular/core': '20' } })
        .framework,
    ).toBe('angular');
    expect(
      detectProject({ dependencies: { react: '19', svelte: '5' } }).framework,
    ).toBe('svelte');
  });

  it('does not know a project with no framework, and finds nothing in an empty manifest', () => {
    expect(detectProject({})).toEqual({
      framework: 'unknown',
      vite: false,
      tailwind: false,
      theme: false,
      motion: false,
      uiAdapters: [],
      otherUi: [],
      otherAnimation: [],
    });
  });
});

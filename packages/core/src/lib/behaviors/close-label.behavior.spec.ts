import { describe, expect, it } from 'vitest';
import { resolveSideSheetCloseLabel } from './side-sheet.behavior';
import { resolveSnackbarCloseLabel } from './snackbar.behavior';

describe('close button labels', () => {
  it('names the side sheet close button after its title by default', () => {
    expect(resolveSideSheetCloseLabel({ title: 'Menu' })).toBe('Close Menu');
    expect(resolveSideSheetCloseLabel({})).toBe('Close');
  });

  it('uses the side sheet closeLabel when given', () => {
    expect(
      resolveSideSheetCloseLabel({
        title: 'Menu',
        closeLabel: 'Fermer le menu',
      }),
    ).toBe('Fermer le menu');
  });

  it('uses the snackbar closeLabel when given, the English default otherwise', () => {
    expect(resolveSnackbarCloseLabel({})).toBe('Close the snackbar');
    expect(resolveSnackbarCloseLabel({ closeLabel: 'Fermer' })).toBe('Fermer');
  });
});

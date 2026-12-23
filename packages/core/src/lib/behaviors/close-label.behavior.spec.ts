import { describe, expect, it } from 'vitest';
import { resolveDialogCloseLabel } from './dialog.behavior';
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

  it('names the dialog close button after its title, or by its closeLabel when given', () => {
    expect(resolveDialogCloseLabel({ title: 'New event' })).toBe(
      'Close New event',
    );
    expect(
      resolveDialogCloseLabel({ title: 'Nouveau', closeLabel: 'Fermer' }),
    ).toBe('Fermer');
  });

  it('uses the snackbar closeLabel when given, the English default otherwise', () => {
    expect(resolveSnackbarCloseLabel({})).toBe('Close the snackbar');
    expect(resolveSnackbarCloseLabel({ closeLabel: 'Fermer' })).toBe('Fermer');
  });
});

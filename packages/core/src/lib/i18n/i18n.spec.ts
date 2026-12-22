import { describe, expect, it } from 'vitest';
import { resolveDialogCloseLabel } from '../behaviors/dialog.behavior';
import { resolveSideSheetCloseLabel } from '../behaviors/side-sheet.behavior';
import { resolveSnackbarCloseLabel } from '../behaviors/snackbar.behavior';
import { DEFAULT_LOCALE, resolveLocale } from './locale';
import { DEFAULT_MESSAGES, formatMessage } from './messages';

describe('formatMessage', () => {
  it('replaces each named placeholder, in the order the language wants', () => {
    expect(
      formatMessage('Élément {position} sur {total}', {
        total: 5,
        position: 2,
      }),
    ).toBe('Élément 2 sur 5');
  });

  it('leaves a placeholder without a value as it is written', () => {
    expect(formatMessage('Fermer {title}', {})).toBe('Fermer {title}');
  });

  it('inserts a value as it is, even one that looks like a placeholder', () => {
    expect(formatMessage('Close {label}', { label: '{label} $&' })).toBe(
      'Close {label} $&',
    );
  });
});

describe('resolveLocale', () => {
  it('is the English defaults when nothing is given', () => {
    expect(resolveLocale({})).toEqual(DEFAULT_LOCALE);
  });

  it('translates the given texts and keeps the others', () => {
    const { messages } = resolveLocale({
      messages: { search: { clear: 'Effacer' } },
    });

    expect(messages.search).toEqual({
      ...DEFAULT_MESSAGES.search,
      clear: 'Effacer',
    });
    expect(messages.snackbar).toEqual(DEFAULT_MESSAGES.snackbar);
  });

  it('fills its gaps with the enclosing locale', () => {
    const french = resolveLocale({
      locale: 'fr',
      weekStartDay: 1,
      messages: { search: { clear: 'Effacer', placeholder: 'Rechercher' } },
    });
    const nested = resolveLocale(
      { locale: 'fr-CA', messages: { search: { clear: 'Vider' } } },
      french,
    );

    expect(nested.locale).toBe('fr-CA');
    expect(nested.weekStartDay).toBe(1);
    expect(nested.messages.search.clear).toBe('Vider');
    expect(nested.messages.search.placeholder).toBe('Rechercher');
  });

  it('counts a text given as undefined as left out', () => {
    const { messages } = resolveLocale({
      messages: { snackbar: { close: undefined } },
    });

    expect(messages.snackbar.close).toBe(DEFAULT_MESSAGES.snackbar.close);
  });

  it('keeps Sunday when it is the given first day, over an enclosing Monday', () => {
    const monday = resolveLocale({ weekStartDay: 1 });

    expect(resolveLocale({ weekStartDay: 0 }, monday).weekStartDay).toBe(0);
  });

  it('does not change the defaults', () => {
    const before = structuredClone(DEFAULT_MESSAGES);
    resolveLocale({ messages: { snackbar: { close: 'Fermer' } } });

    expect(DEFAULT_MESSAGES).toEqual(before);
  });
});

describe('close labels', () => {
  const { messages } = resolveLocale({
    messages: {
      dialog: { close: 'Fermer {title}' },
      sideSheet: { close: 'Fermer', closeTitled: 'Fermer {title}' },
      snackbar: { close: 'Masquer' },
    },
  });

  it('name what closes, in the given language', () => {
    expect(resolveDialogCloseLabel({ title: 'Trajet' }, messages)).toBe(
      'Fermer Trajet',
    );
    expect(resolveSideSheetCloseLabel({ title: 'Filtres' }, messages)).toBe(
      'Fermer Filtres',
    );
    expect(resolveSideSheetCloseLabel({}, messages)).toBe('Fermer');
    expect(resolveSnackbarCloseLabel({}, messages)).toBe('Masquer');
  });

  it('give way to the label of the component', () => {
    expect(
      resolveDialogCloseLabel({ closeLabel: 'OK', title: 'T' }, messages),
    ).toBe('OK');
    expect(
      resolveSideSheetCloseLabel({ closeLabel: 'OK', title: 'F' }, messages),
    ).toBe('OK');
    expect(resolveSnackbarCloseLabel({ closeLabel: 'OK' }, messages)).toBe(
      'OK',
    );
  });
});

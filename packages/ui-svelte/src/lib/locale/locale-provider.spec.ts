import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import type { LocaleOptions } from '@udixio/core';
import {
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  onTestFinished,
} from 'vitest';
import CalendarFixture from './locale-calendar.fixture.svelte';
import DialogFixture from './locale-dialog.fixture.svelte';
import NestedFixture from './locale-nested.fixture.svelte';
import Fixture from './locale.fixture.svelte';
import RtlFixture from './rtl.fixture.svelte';

const FRENCH: LocaleOptions = {
  locale: 'fr',
  weekStartDay: 1,
  messages: {
    carousel: {
      roleDescription: 'carrousel',
      slideRoleDescription: 'diapositive',
      slideLabel: '{position} sur {total}',
    },
    chips: { label: 'Étiquettes', add: 'Ajouter à {label}' },
    datePicker: { previousMonth: 'Mois précédent', nextMonth: 'Mois suivant' },
    dialog: { close: 'Fermer {title}' },
    fabMenu: { close: 'Fermer {label}', actions: 'Actions de {label}' },
    navigationRail: { openMenu: 'Ouvrir le menu' },
    search: { placeholder: 'Rechercher', clear: 'Effacer' },
    sideSheet: { closeTitled: 'Fermer {title}' },
    snackbar: { close: 'Fermer' },
    textField: { chooseDate: 'Choisir une date' },
  },
};

beforeAll(() => {
  class NoopObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.assign(globalThis, {
    ResizeObserver: globalThis.ResizeObserver ?? NoopObserver,
    IntersectionObserver: globalThis.IntersectionObserver ?? NoopObserver,
  });
});

afterEach(() => cleanup());

describe('LocaleProvider', () => {
  it('gives the components under it their texts', () => {
    render(Fixture, { props: { options: FRENCH } });

    for (const name of [
      'Fermer Créer',
      'Ouvrir le menu',
      'Effacer',
      'Fermer Filtres',
      'Fermer',
      'Choisir une date',
    ])
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Rechercher')).toBeInTheDocument();
    expect(screen.getByLabelText('Étiquettes')).toBeInTheDocument();
    expect(screen.getByLabelText('Ajouter à Étiquettes')).toBeInTheDocument();
    expect(screen.getByLabelText('Actions de Créer')).toBeInTheDocument();
    expect(screen.getByLabelText('2 sur 2')).toHaveAttribute(
      'aria-roledescription',
      'diapositive',
    );
    expect(
      document.querySelector('[aria-roledescription="carrousel"]'),
    ).not.toBeNull();
  });

  it('gives its text to a dialog, which renders in the body', () => {
    render(DialogFixture, { props: { options: FRENCH } });

    expect(
      screen.getByRole('button', { name: 'Fermer Trajet' }),
    ).toBeInTheDocument();
  });

  it('gives the calendar its month names, its first day and its texts', () => {
    render(CalendarFixture, { props: { options: FRENCH } });

    expect(screen.getByRole('grid').getAttribute('aria-label')).toMatch(
      /^juin 2026$/i,
    );
    expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent(/^L/i);
    expect(
      screen.getByRole('button', { name: 'Mois suivant' }),
    ).toBeInTheDocument();
  });

  it('keeps the English text of what is not translated, and gives way to a prop', () => {
    render(NestedFixture, {
      props: {
        options: { messages: { snackbar: { close: 'Fermer' } } },
        closeLabel: 'Compris',
      },
    });

    expect(screen.getByRole('button', { name: 'Compris' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Close Filters' }),
    ).toBeInTheDocument();
  });

  it('fills its gaps with the enclosing provider, and follows a change of language', async () => {
    const { rerender } = render(NestedFixture, {
      props: { options: { messages: { snackbar: { close: 'Fermer' } } } },
    });
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeInTheDocument();

    await rerender({ options: { messages: { snackbar: { close: 'إغلاق' } } } });
    expect(screen.getByRole('button', { name: 'إغلاق' })).toBeInTheDocument();
  });
});

describe('right to left, the left arrow goes towards the end', () => {
  it('in a slider, a tab row and a calendar', async () => {
    // jsdom does not inherit `direction`, so every element is given it.
    const style = document.createElement('style');
    style.textContent = '* { direction: rtl }';
    document.head.append(style);
    onTestFinished(() => style.remove());
    render(RtlFixture);
    const slider = screen.getByRole('slider');
    const [first, second] = screen.getAllByRole('tab');
    const day = document.querySelector(
      `[data-date="${new Date(2026, 5, 15).toDateString()}"]`,
    )!;

    await fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(Number(slider.getAttribute('aria-valuenow'))).toBeGreaterThan(30);
    await fireEvent.keyDown(first!, { key: 'ArrowLeft' });
    expect(second).toHaveAttribute('aria-selected', 'true');
    await fireEvent.keyDown(day, { key: 'ArrowLeft' });
    expect(document.querySelector('[data-date][tabindex="0"]')).toHaveAttribute(
      'data-date',
      new Date(2026, 5, 16).toDateString(),
    );
  });
});

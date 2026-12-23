import '@testing-library/jest-dom';
import type { LocaleOptions } from '@udixio/core';
import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  Carousel,
  CarouselItem,
  Chips,
  DatePicker,
  Dialog,
  FabMenu,
  LocaleProvider,
  NavigationRail,
  Search,
  SideSheet,
  Snackbar,
  TextField,
} from '../lib/index.js';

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

describe('LocaleProvider', () => {
  it('gives the components under it their texts', () => {
    render(
      <LocaleProvider {...FRENCH}>
        <Carousel>
          <CarouselItem>One</CarouselItem>
          <CarouselItem>Two</CarouselItem>
        </Carousel>
        <Chips items={[{ label: 'Bleu' }]} onItemsChange={() => undefined} />
        <FabMenu
          label="Créer"
          icon="M0 0h24v24H0z"
          actions={[{ id: 'note', label: 'Note', icon: 'M0 0h24v24H0z' }]}
          defaultOpen
        />
        <NavigationRail />
        <Search label="Recherche" defaultQuery="bleu" />
        <SideSheet title="Filtres">Contenu</SideSheet>
        <Snackbar message="Envoyé" />
        <TextField label="Date" name="date" type="date" />
      </LocaleProvider>,
    );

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
    render(
      <LocaleProvider {...FRENCH}>
        <Dialog variant="full-screen" title="Trajet" defaultOpen />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('button', { name: 'Fermer Trajet' }),
    ).toBeInTheDocument();
  });

  it('gives the calendar its month names, its first day and its texts', () => {
    render(
      <LocaleProvider {...FRENCH}>
        <DatePicker defaultValue={new Date(2026, 5, 15)} />
      </LocaleProvider>,
    );

    expect(screen.getByRole('grid').getAttribute('aria-label')).toMatch(
      /^juin 2026$/i,
    );
    expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent(/^L/i);
    expect(
      screen.getByRole('button', { name: 'Mois suivant' }),
    ).toBeInTheDocument();
  });

  it('keeps the English text of what is not translated, and gives way to a prop', () => {
    render(
      <LocaleProvider messages={{ snackbar: { close: 'Fermer' } }}>
        <Snackbar message="One" closeLabel="Compris" />
        <SideSheet title="Filters">Content</SideSheet>
      </LocaleProvider>,
    );

    expect(screen.getByRole('button', { name: 'Compris' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Close Filters' }),
    ).toBeInTheDocument();
  });

  it('fills its gaps with the enclosing provider, and follows a change of language', () => {
    const page = (close: string) => (
      <LocaleProvider messages={{ snackbar: { close } }}>
        <LocaleProvider messages={{ search: { placeholder: 'Rechercher' } }}>
          <Snackbar message="One" />
        </LocaleProvider>
      </LocaleProvider>
    );
    const { rerender } = render(page('Fermer'));
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeInTheDocument();

    rerender(page('إغلاق'));
    expect(screen.getByRole('button', { name: 'إغلاق' })).toBeInTheDocument();
  });
});

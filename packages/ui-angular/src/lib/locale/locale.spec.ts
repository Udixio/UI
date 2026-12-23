import {
  ChangeDetectionStrategy,
  Component,
  signal,
  type Type,
} from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { LocaleOptions } from '@udixio/core';
import { Carousel } from '../carousel/carousel';
import { CarouselItem } from '../carousel/carousel-item';
import { Chips } from '../chips/chips';
import { DatePicker } from '../date-picker/date-picker';
import { Dialog } from '../dialog/dialog';
import { FabMenu } from '../fab-menu/fab-menu';
import { NavigationRail } from '../navigation-rail/navigation-rail';
import { Search } from '../search/search';
import { SideSheet } from '../side-sheet/side-sheet';
import { Slider } from '../slider/slider';
import { Snackbar } from '../snackbar/snackbar';
import { Tab } from '../tabs/tab';
import { Tabs } from '../tabs/tabs';
import { TextField } from '../text-field/text-field';
import { provideLocale } from './locale';

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as any).ResizeObserver ??= NoopObserver;
(globalThis as any).IntersectionObserver ??= NoopObserver;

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

@Component({
  imports: [
    Carousel,
    CarouselItem,
    Chips,
    FabMenu,
    NavigationRail,
    Search,
    SideSheet,
    Snackbar,
    TextField,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-carousel>
      <udx-carousel-item>One</udx-carousel-item>
      <udx-carousel-item>Two</udx-carousel-item>
    </udx-carousel>
    <udx-chips [items]="[{ label: 'Bleu' }]" />
    <udx-fab-menu
      label="Créer"
      [icon]="icon"
      [actions]="[{ id: 'note', label: 'Note', icon }]"
      [defaultOpen]="true"
    />
    <udx-navigation-rail />
    <udx-search label="Recherche" defaultQuery="bleu" />
    <udx-side-sheet title="Filtres">Contenu</udx-side-sheet>
    <udx-snackbar message="Envoyé" />
    <udx-text-field label="Date" name="date" type="date" />
  `,
})
class PageHost {
  protected readonly icon = 'M0 0h24v24H0z';
}

@Component({
  imports: [Dialog],
  template: `<udx-dialog variant="full-screen" title="Trajet" defaultOpen />`,
})
class DialogHost {}

@Component({
  imports: [DatePicker],
  template: `<udx-date-picker [defaultValue]="date" />`,
})
class CalendarHost {
  protected readonly date = new Date(2026, 5, 15);
}

@Component({
  imports: [Snackbar, SideSheet],
  template: `
    <udx-snackbar message="One" closeLabel="Compris" />
    <udx-side-sheet title="Filters">Content</udx-side-sheet>
  `,
})
class PropsHost {}

@Component({
  selector: 'udx-test-inner',
  imports: [Snackbar],
  providers: [
    provideLocale({ messages: { search: { placeholder: 'Rechercher' } } }),
  ],
  template: `<udx-snackbar message="One" />`,
})
class InnerHost {}

@Component({
  imports: [InnerHost],
  template: `<udx-test-inner />`,
})
class NestedHost {}

@Component({
  imports: [DatePicker, Slider, Tabs, Tab],
  template: `
    <udx-slider name="volume" [defaultValue]="30" />
    <udx-tabs>
      <udx-tab label="One" />
      <udx-tab label="Two" />
    </udx-tabs>
    <udx-date-picker [defaultValue]="date" />
  `,
})
class RtlHost {
  protected readonly date = new Date(2026, 5, 15);
}

let fixture: ComponentFixture<unknown>;

function create(host: Type<unknown>): HTMLElement {
  fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  return fixture.nativeElement;
}

const labels = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('[aria-label]'), (element) =>
    element.getAttribute('aria-label'),
  );

const press = (element: Element, key: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  );
  fixture.detectChanges();
};

describe('provideLocale', () => {
  it('gives the components their texts', () => {
    TestBed.configureTestingModule({ providers: [provideLocale(FRENCH)] });
    const root = create(PageHost);

    expect(labels(root)).toEqual(
      expect.arrayContaining([
        '2 sur 2',
        'Étiquettes',
        'Ajouter à Étiquettes',
        'Fermer Créer',
        'Actions de Créer',
        'Ouvrir le menu',
        'Effacer',
        'Fermer Filtres',
        'Fermer',
        'Choisir une date',
      ]),
    );
    expect(root.querySelector('[placeholder="Rechercher"]')).not.toBeNull();
    expect(
      root.querySelector('[aria-roledescription="carrousel"]'),
    ).not.toBeNull();
    expect(
      root.querySelector('[aria-roledescription="diapositive"]'),
    ).not.toBeNull();
  });

  it('gives its text to a dialog, which renders in the body', () => {
    TestBed.configureTestingModule({ providers: [provideLocale(FRENCH)] });
    create(DialogHost);
    // A dialog renders once the page is in the browser, after the first render.
    fixture.detectChanges();

    expect(labels(document.body)).toContain('Fermer Trajet');
  });

  it('gives the calendar its month names, its first day and its texts', () => {
    TestBed.configureTestingModule({ providers: [provideLocale(FRENCH)] });
    const root = create(CalendarHost);

    expect(
      root.querySelector('[role="grid"]')?.getAttribute('aria-label'),
    ).toMatch(/^juin 2026$/i);
    expect(
      root.querySelector('[role="columnheader"]')?.textContent?.trim(),
    ).toMatch(/^L/i);
    expect(labels(root)).toContain('Mois suivant');
  });

  it('keeps the English text of what is not translated, and gives way to an input', () => {
    TestBed.configureTestingModule({
      providers: [
        provideLocale({ messages: { snackbar: { close: 'Fermer' } } }),
      ],
    });
    const root = create(PropsHost);

    expect(labels(root)).toEqual(
      expect.arrayContaining(['Compris', 'Close Filters']),
    );
  });

  it('fills its gaps with the enclosing locale, and follows a change of language', () => {
    const locale = signal<LocaleOptions>({
      messages: { snackbar: { close: 'Fermer' } },
    });
    TestBed.configureTestingModule({
      providers: [provideLocale(() => locale)],
    });
    const root = create(NestedHost);
    expect(labels(root)).toContain('Fermer');

    locale.set({ messages: { snackbar: { close: 'إغلاق' } } });
    fixture.detectChanges();
    expect(labels(root)).toContain('إغلاق');
  });
});

describe('right to left, the left arrow goes towards the end', () => {
  // jsdom does not inherit `direction`, so every element is given it.
  const style = document.createElement('style');
  style.textContent = '* { direction: rtl }';
  beforeAll(() => document.head.append(style));
  afterAll(() => style.remove());

  it('in a slider, a tab row and a calendar', () => {
    const root = create(RtlHost);
    const slider = root.querySelector('[role="slider"]')!;
    const tabs = root.querySelectorAll<HTMLElement>('[role="tab"]');
    const day = root.querySelector<HTMLElement>(
      `[data-date="${new Date(2026, 5, 15).toDateString()}"]`,
    )!;

    press(slider, 'ArrowLeft');
    expect(Number(slider.getAttribute('aria-valuenow'))).toBeGreaterThan(30);
    press(tabs[0]!, 'ArrowLeft');
    expect(tabs[1]!.getAttribute('aria-selected')).toBe('true');
    press(day, 'ArrowLeft');
    expect(
      root
        .querySelector('[data-date][tabindex="0"]')
        ?.getAttribute('data-date'),
    ).toBe(new Date(2026, 5, 16).toDateString());
  });
});

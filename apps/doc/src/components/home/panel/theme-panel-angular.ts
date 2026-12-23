import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { iRestartAlt } from '@udixio/icons-rounded-400/restart_alt';
import { iShuffle } from '@udixio/icons-rounded-400/shuffle';
import { Button, Chip, IconButton, Slider, Switch } from '@udixio/ui-angular';
import { PANEL_ROLES, panelLook, panelWords } from './panelLook';
import {
  nextColor,
  PANEL_VARIANTS,
  panelStore,
  resetTheme,
  setContrast,
  setDark,
  setVariant,
} from './panelStore';

/** The theme of the site, set with the components of `@udixio/ui-angular`. */
@Component({
  selector: 'docs-theme-panel-angular',
  standalone: true,
  imports: [Button, Chip, IconButton, Slider, Switch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="look.root">
      <div [class]="look.header">
        <span [class]="look.title">{{ words.title }}</span>
        <span [class]="look.mode" aria-hidden="true">{{ words.mode }}</span>
        <udx-switch
          [aria-label]="words.mode"
          [checked]="site().isDark"
          (checkedChange)="setDark($event)"
        />
      </div>
      <div [class]="look.palette">
        <span [class]="look.source">{{ site().source }}</span>
        @for (role of roles; track role) {
          <span [class]="look.role + ' ' + role"></span>
        }
      </div>
      <div [class]="look.variants">
        @for (item of variants; track item.name) {
          <udx-chip
            [label]="item.name"
            [selected]="site().variant === item.name"
            (selectedChange)="setVariant(item.name)"
          />
        }
      </div>
      <div [class]="look.contrast">
        <div [class]="look.contrastLabel">
          <span>{{ words.contrast }}</span>
          <span [class]="look.contrastValue">{{ site().contrast }}</span>
        </div>
        <udx-slider
          [aria-label]="words.contrast"
          [min]="-1"
          [max]="1"
          [step]="0.25"
          [value]="site().contrast"
          (valueChange)="setContrast($event)"
        />
      </div>
      <div [class]="look.actions">
        <udx-button
          [class]="look.color"
          size="medium"
          [icon]="shuffleIcon"
          [label]="words.color"
          (click)="nextColor()"
        />
        <udx-icon-button
          variant="tonal"
          size="medium"
          [icon]="resetIcon"
          [label]="words.reset"
          (click)="resetTheme()"
        />
      </div>
    </div>
  `,
})
export class ThemePanelAngular {
  protected readonly look = panelLook;
  protected readonly words = panelWords;
  protected readonly roles = PANEL_ROLES;
  protected readonly variants = PANEL_VARIANTS;
  protected readonly shuffleIcon = iShuffle;
  protected readonly resetIcon = iRestartAlt;
  protected readonly setDark = setDark;
  protected readonly setVariant = setVariant;
  protected readonly setContrast = setContrast;
  protected readonly nextColor = nextColor;
  protected readonly resetTheme = resetTheme;
  protected readonly site = signal(panelStore.get());

  constructor() {
    inject(DestroyRef).onDestroy(
      panelStore.subscribe((site) => this.site.set(site)),
    );
  }
}

// The Angular reading of the step 5c components fixture (spec §8, D11): one figure per component, with the control that opens, shows or
// hides it. The island takes the component it shows as an input. Not a documentation example.
import {
  ChangeDetectionStrategy,
  Component,
  input,
  signal,
} from '@angular/core';
import {
  Badge,
  Button,
  ContextMenu,
  Icon,
  MenuItem,
  Motion,
  ProgressIndicator,
  Snackbar,
} from '@udixio/ui-angular';
import { iInbox } from '@udixio/icons-rounded-400/inbox';
import type { FixtureFigure } from '../../components/motion/step5-components';
import '../../components/motion/step5-motions';

@Component({
  selector: 'docs-motion-fixture-step5-components-angular',
  imports: [
    Badge,
    Button,
    ContextMenu,
    Icon,
    MenuItem,
    Motion,
    ProgressIndicator,
    Snackbar,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (component()) {
      @case ('snackbar') {
        <div class="flex flex-col items-start gap-4">
          <udx-button
            data-step5c-control
            size="small"
            variant="tonal"
            [label]="open() ? 'Close the message' : 'Open the message'"
            (click)="open.set(!open())"
          />
          <udx-snackbar
            message="Draft saved"
            [open]="open()"
            (openChange)="open.set($event)"
          />
        </div>
      }
      @case ('snackbar-lift') {
        <div class="flex flex-col items-start gap-4">
          <udx-button
            data-step5c-control
            size="small"
            variant="tonal"
            [label]="open() ? 'Close the message' : 'Open the message'"
            (click)="open.set(!open())"
          />
          <udx-snackbar
            udxHover="step5-lift"
            message="Draft saved"
            [open]="open()"
            (openChange)="open.set($event)"
          />
        </div>
      }
      @case ('snackbar-grow') {
        <div class="flex flex-col items-start gap-4">
          <udx-button
            data-step5c-control
            size="small"
            variant="tonal"
            [label]="open() ? 'Close the message' : 'Open the message'"
            (click)="open.set(!open())"
          />
          <udx-snackbar
            udxHover="step5-pulse"
            message="Draft saved"
            [open]="open()"
            (openChange)="open.set($event)"
          />
        </div>
      }
      @case ('badge') {
        <div class="flex flex-wrap items-center gap-6">
          <udx-icon
            [icon]="inbox"
            udxBadge="3"
            udxBadgeDescription="3 unread messages"
            [udxBadgeVisible]="badgeShown()"
          />
          <udx-button
            data-step5c-control
            size="small"
            variant="tonal"
            [label]="badgeShown() ? 'Hide the badge' : 'Show the badge'"
            (click)="badgeShown.set(!badgeShown())"
          />
        </div>
      }
      @case ('menu') {
        <udx-context-menu accessibleLabel="Draft actions">
          <udx-button
            contextMenuTrigger
            data-step5c-control
            variant="outlined"
            size="small"
            label="Open the menu"
          />
          <udx-menu-item label="Rename" />
          <udx-menu-item label="Duplicate" />
        </udx-context-menu>
      }
      @case ('circular-progress') {
        <div class="flex flex-col items-start gap-4">
          <udx-button
            data-step5c-control
            size="small"
            variant="tonal"
            [label]="shown() ? 'Hide the spinner' : 'Show the spinner'"
            (click)="shown.set(!shown())"
          />
          @if (shown()) {
            <udx-progress-indicator
              variant="circular-indeterminate"
              aria-label="Loading"
            />
          }
        </div>
      }
      @case ('linear-progress') {
        <div class="flex w-48 flex-col items-start gap-4">
          <udx-button
            data-step5c-control
            size="small"
            variant="tonal"
            [label]="shown() ? 'Hide the bar' : 'Show the bar'"
            (click)="shown.set(!shown())"
          />
          @if (shown()) {
            <udx-progress-indicator
              variant="linear-indeterminate"
              aria-label="Loading"
              class="w-full"
            />
          }
        </div>
      }
    }
  `,
})
export class MotionFixtureStep5ComponentsAngular {
  readonly component = input<FixtureFigure>();
  protected readonly open = signal(false);
  protected readonly shown = signal(true);
  protected readonly badgeShown = signal(false);
  protected readonly inbox = iInbox;
}

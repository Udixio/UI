import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  Button,
  Dialog,
  DialogActions,
  Select,
  TextField,
} from '@udixio/ui-angular';

@Component({
  selector: 'dialog-full-screen-angular-example',
  standalone: true,
  imports: [Button, Dialog, DialogActions, Select, TextField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-button variant="tonal" label="New event" (click)="open = true" />
    <udx-dialog
      variant="full-screen"
      title="New event"
      closeLabel="Close without saving"
      [(open)]="open"
    >
      <udx-button
        udxDialogActions
        size="small"
        variant="text"
        label="Save"
        (click)="open = false"
      />
      <div class="mx-auto flex max-w-xl flex-col gap-4">
        <udx-text-field
          variant="outlined"
          label="Event name"
          [(value)]="name"
        />
        <udx-select
          variant="outlined"
          label="Calendar"
          [options]="calendars"
          [(value)]="calendar"
        />
      </div>
    </udx-dialog>
  `,
})
export class DialogFullScreenAngular {
  protected readonly calendars = [
    { value: 'personal', label: 'Personal' },
    { value: 'work', label: 'Work' },
    { value: 'family', label: 'Family' },
  ];
  protected open = false;
  protected name = '';
  protected calendar: string | null = 'personal';
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { iDelete } from '@udixio/icons-rounded-400/delete';
import { Button, Dialog, DialogActions } from '@udixio/ui-angular';

@Component({
  selector: 'dialog-basic-angular-example',
  standalone: true,
  imports: [Button, Dialog, DialogActions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-button label="Delete the album" (click)="open = true" />
    <udx-dialog
      [icon]="deleteIcon"
      title="Delete the album?"
      supportingText="Its 48 photos stay in your library."
      [(open)]="open"
    >
      <ng-container udxDialogActions>
        <udx-button
          size="small"
          variant="text"
          label="Cancel"
          (click)="open = false"
        />
        <udx-button
          size="small"
          variant="text"
          label="Delete"
          (click)="open = false"
        />
      </ng-container>
    </udx-dialog>
  `,
})
export class DialogBasicAngular {
  protected readonly deleteIcon = iDelete;
  protected open = false;
}

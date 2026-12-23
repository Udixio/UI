import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Button, Dialog, DialogActions } from '@udixio/ui-angular';

@Component({
  selector: 'dialog-alert-angular-example',
  standalone: true,
  imports: [Button, Dialog, DialogActions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-start gap-3">
      <udx-button
        variant="outlined"
        label="Leave the page"
        (click)="open = true"
      />
      <p class="text-body-medium text-on-surface-variant" role="status">
        {{ answer }}
      </p>
      <udx-dialog
        role="alertdialog"
        [dismissible]="false"
        title="Save your changes?"
        supportingText="Your draft is lost if you leave without saving it."
        [(open)]="open"
      >
        <ng-container udxDialogActions>
          <udx-button
            size="small"
            variant="text"
            label="Discard"
            (click)="choose('The draft was discarded.')"
          />
          <udx-button
            size="small"
            variant="text"
            label="Save"
            (click)="choose('The draft was saved.')"
          />
        </ng-container>
      </udx-dialog>
    </div>
  `,
})
export class DialogAlertAngular {
  protected open = false;
  protected answer = '';

  protected choose(next: string): void {
    this.answer = next;
    this.open = false;
  }
}

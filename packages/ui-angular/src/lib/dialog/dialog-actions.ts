import { Directive } from '@angular/core';

/**
 * Marks the buttons that a `udx-dialog` shows as its actions: put it on each button, or on an `ng-container` around them.
 */
@Directive({ selector: '[udxDialogActions]', standalone: true })
export class DialogActions {}

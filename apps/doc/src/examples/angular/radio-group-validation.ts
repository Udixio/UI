import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Button, Radio, RadioGroup } from '@udixio/ui-angular';

@Component({
  selector: 'radio-group-validation-angular-example',
  standalone: true,
  imports: [Button, Radio, RadioGroup],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="flex flex-col items-start gap-4"
      novalidate
      (submit)="submit($event)"
    >
      <p id="radio-angular-delivery" class="text-title-medium">Delivery</p>
      <udx-radio-group
        aria-labelledby="radio-angular-delivery"
        aria-describedby="radio-angular-delivery-description"
        name="delivery"
        [(value)]="delivery"
        required
        [invalid]="invalid"
      >
        @for (option of options; track option.value) {
          <div class="flex items-center gap-3">
            <udx-radio
              [id]="'radio-angular-' + option.value"
              [value]="option.value"
            />
            <label [for]="'radio-angular-' + option.value">{{
              option.label
            }}</label>
          </div>
        }
      </udx-radio-group>
      <p
        id="radio-angular-delivery-description"
        [class]="invalid ? 'text-error' : 'text-on-surface-variant'"
        aria-live="polite"
      >
        {{ invalid ? 'Choose a delivery.' : 'Required to continue.' }}
      </p>
      <udx-button type="submit" label="Continue" />
    </form>
  `,
})
export class RadioGroupValidationAngular {
  protected readonly options = [
    { value: 'home', label: 'At home' },
    { value: 'pickup', label: 'At a pickup point' },
  ];
  protected delivery: string | null = null;
  protected submitted = false;

  protected get invalid(): boolean {
    return this.submitted && !this.delivery;
  }

  protected submit(event: SubmitEvent): void {
    event.preventDefault();
    this.submitted = true;
  }
}

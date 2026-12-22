import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Radio, RadioGroup } from '@udixio/ui-angular';

@Component({
  selector: 'radio-group-states-angular-example',
  standalone: true,
  imports: [Radio, RadioGroup],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-radio-group aria-label="Theme" [(value)]="theme">
      @for (option of options; track option.value) {
        <div class="flex items-center gap-3">
          <udx-radio
            [id]="'radio-angular-' + option.value"
            [value]="option.value"
            [disabled]="option.disabled"
          />
          <label [for]="'radio-angular-' + option.value">{{
            option.label
          }}</label>
        </div>
      }
    </udx-radio-group>
  `,
})
export class RadioGroupStatesAngular {
  protected readonly options = [
    { value: 'light', label: 'Light', disabled: false },
    { value: 'dark', label: 'Dark', disabled: false },
    { value: 'system', label: 'Same as the system', disabled: false },
    { value: 'schedule', label: 'On a schedule', disabled: true },
  ];
  protected theme: string | null = 'light';
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Button, Select } from '@udixio/ui-angular';

@Component({
  selector: 'select-validation-angular-example',
  standalone: true,
  imports: [Button, Select],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="flex w-full max-w-xs flex-col items-start gap-4"
      novalidate
      (submit)="submit($event)"
    >
      <udx-select
        class="w-full"
        variant="outlined"
        label="Size"
        name="size"
        [options]="sizes"
        [(value)]="size"
        required
        supportingText="Required to continue."
        [errorText]="submitted && !size ? 'Choose a size.' : null"
      />
      <udx-button type="submit" label="Add to the cart" />
    </form>
  `,
})
export class SelectValidationAngular {
  protected readonly sizes = [
    { value: 's', label: 'Small' },
    { value: 'm', label: 'Medium' },
    { value: 'l', label: 'Large' },
  ];
  protected size: string | null = null;
  protected submitted = false;

  protected submit(event: SubmitEvent): void {
    event.preventDefault();
    this.submitted = true;
  }
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Select } from '@udixio/ui-angular';

@Component({
  selector: 'select-variants-angular-example',
  standalone: true,
  imports: [Select],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid w-full max-w-xl gap-4 sm:grid-cols-2">
      <udx-select label="Country" [options]="countries" [(value)]="country" />
      <udx-select
        variant="outlined"
        label="Country"
        [options]="countries"
        [(value)]="country"
      />
    </div>
  `,
})
export class SelectVariantsAngular {
  protected readonly countries = [
    { value: 'be', label: 'Belgium' },
    { value: 'fr', label: 'France' },
    { value: 'it', label: 'Italy' },
    { value: 'jp', label: 'Japan' },
  ];
  protected country: string | null = 'fr';
}

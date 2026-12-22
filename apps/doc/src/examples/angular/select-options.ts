import { ChangeDetectionStrategy, Component } from '@angular/core';
import { iGroup } from '@udixio/icons-rounded-400/group';
import { iLock } from '@udixio/icons-rounded-400/lock';
import { iPublic } from '@udixio/icons-rounded-400/public';
import { iVisibility } from '@udixio/icons-rounded-400/visibility';
import { Select } from '@udixio/ui-angular';

@Component({
  selector: 'select-options-angular-example',
  standalone: true,
  imports: [Select],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="w-full max-w-xs">
      <udx-select
        label="Who can see it"
        placeholder="Choose an audience"
        supportingText="You can change it later."
        [leadingIcon]="visibilityIcon"
        [options]="audiences"
      />
    </div>
  `,
})
export class SelectOptionsAngular {
  protected readonly visibilityIcon = iVisibility;
  protected readonly audiences = [
    { value: 'everyone', label: 'Everyone', leadingIcon: iPublic },
    { value: 'team', label: 'My team', leadingIcon: iGroup },
    { value: 'me', label: 'Only me', leadingIcon: iLock, disabled: true },
  ];
}

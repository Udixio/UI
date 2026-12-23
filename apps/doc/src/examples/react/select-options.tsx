import { iGroup } from '@udixio/icons-rounded-400/group';
import { iLock } from '@udixio/icons-rounded-400/lock';
import { iPublic } from '@udixio/icons-rounded-400/public';
import { iVisibility } from '@udixio/icons-rounded-400/visibility';
import { Select } from '@udixio/ui-react';

const audiences = [
  { value: 'everyone', label: 'Everyone', leadingIcon: iPublic },
  { value: 'team', label: 'My team', leadingIcon: iGroup },
  { value: 'me', label: 'Only me', leadingIcon: iLock, disabled: true },
];

export default function SelectOptionsReact() {
  return (
    <div className="w-full max-w-xs">
      <Select
        label="Who can see it"
        placeholder="Choose an audience"
        supportingText="You can change it later."
        leadingIcon={iVisibility}
        options={audiences}
      />
    </div>
  );
}

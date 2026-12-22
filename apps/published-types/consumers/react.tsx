import { iAdd } from '@udixio/icons-rounded-400/add';
import { Button, Chips, FabMenu, TextField } from '@udixio/ui-react';

export const App = () => (
  <>
    <Button label="Save" />
    <Chips label="Media" items={[{ id: 'a', label: 'Videos' }]} />
    <TextField
      label="Country"
      name="country"
      type="select"
      options={[{ value: 'fr', label: 'France' }]}
    />
    <FabMenu
      label="Create"
      icon={iAdd}
      actions={[{ id: 'a', label: 'New file' }]}
    />
    {/* @ts-expect-error The items are a list. */}
    <Chips label="Media" items={5} />
    {/* @ts-expect-error An option has a value. */}
    <TextField label="Country" name="country" options={[{ text: 'France' }]} />
  </>
);

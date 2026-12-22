import { iAdd } from '@udixio/icons-rounded-400/add';
import {
  Button,
  Chips,
  Dialog,
  FabMenu,
  Radio,
  RadioGroup,
  Select,
  TextField,
} from '@udixio/ui-react';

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
    <Dialog
      title="Delete the file?"
      role="alertdialog"
      actions={<Button label="Delete" variant="text" />}
      onOpenChange={(open: boolean) => open}
    />
    <RadioGroup
      defaultValue="card"
      onValueChange={(value: string) => value}
      aria-label="Payment"
    >
      <Radio value="card" id="card" />
    </RadioGroup>
    <Select
      label="Country"
      options={[{ value: 'fr', label: 'France' }]}
      onValueChange={(value: string) => value}
    />
    {/* @ts-expect-error The items are a list. */}
    <Chips label="Media" items={5} />
    {/* @ts-expect-error An option has a value. */}
    <TextField label="Country" name="country" options={[{ text: 'France' }]} />
    {/* @ts-expect-error A dialog has a title. */}
    <Dialog />
    {/* @ts-expect-error A radio has a value. */}
    <Radio />
    {/* @ts-expect-error An option has a value. */}
    <Select label="Country" options={[{ label: 'France' }]} />
  </>
);

import { useState } from 'react';
import { Button, Dialog, Select, TextField } from '@udixio/ui-react';

const calendars = [
  { value: 'personal', label: 'Personal' },
  { value: 'work', label: 'Work' },
  { value: 'family', label: 'Family' },
];

export default function DialogFullScreenReact() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [calendar, setCalendar] = useState('personal');

  return (
    <>
      <Button
        variant="tonal"
        label="New event"
        onClick={() => setOpen(true)}
      />
      <Dialog
        variant="full-screen"
        title="New event"
        closeLabel="Close without saving"
        open={open}
        onOpenChange={setOpen}
        actions={
          <Button size="small" variant="text" label="Save" onClick={() => setOpen(false)} />
        }
      >
        <div className="mx-auto flex max-w-xl flex-col gap-4">
          <TextField
            variant="outlined"
            label="Event name"
            value={name}
            onChange={setName}
          />
          <Select
            variant="outlined"
            label="Calendar"
            options={calendars}
            value={calendar}
            onValueChange={setCalendar}
          />
        </div>
      </Dialog>
    </>
  );
}

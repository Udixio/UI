import { useState } from 'react';
import { iDelete } from '@udixio/icons-rounded-400/delete';
import { Button, Dialog } from '@udixio/ui-react';

export default function DialogBasicReact() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <Button label="Delete the album" onClick={() => setOpen(true)} />
      <Dialog
        icon={iDelete}
        title="Delete the album?"
        supportingText="Its 48 photos stay in your library."
        open={open}
        onOpenChange={setOpen}
        actions={
          <>
            <Button size="small" variant="text" label="Cancel" onClick={close} />
            <Button size="small" variant="text" label="Delete" onClick={close} />
          </>
        }
      />
    </>
  );
}

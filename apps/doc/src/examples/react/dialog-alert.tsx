import { useState } from 'react';
import { Button, Dialog } from '@udixio/ui-react';

export default function DialogAlertReact() {
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState('');

  const choose = (next: string) => {
    setAnswer(next);
    setOpen(false);
  };

  return (
    <div className="flex flex-col items-start gap-3">
      <Button
        variant="outlined"
        label="Leave the page"
        onClick={() => setOpen(true)}
      />
      <p className="text-body-medium text-on-surface-variant" role="status">
        {answer}
      </p>
      <Dialog
        role="alertdialog"
        dismissible={false}
        title="Save your changes?"
        supportingText="Your draft is lost if you leave without saving it."
        open={open}
        onOpenChange={setOpen}
        actions={
          <>
            <Button
              size="small"
              variant="text"
              label="Discard"
              onClick={() => choose('The draft was discarded.')}
            />
            <Button
              size="small"
              variant="text"
              label="Save"
              onClick={() => choose('The draft was saved.')}
            />
          </>
        }
      />
    </div>
  );
}

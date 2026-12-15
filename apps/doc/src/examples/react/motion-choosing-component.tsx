import { useState } from 'react';
import { Button, Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

// Two Udixio Buttons, two triggers. <Motion as={Button}> renders the Button itself and takes its props: the
// press moves the Button's own <button>, with no wrapper box around it.
export function SaveAndShare() {
  // Each new value of shares replays the shake.
  const [shares, setShares] = useState(0);

  return (
    // gap spaces the buttons: a structural utility such as space-x-4 would not reach them.
    <div className="flex flex-wrap items-center gap-4">
      <Motion as={Button} press="dip" size="small" label="Save" />
      <Motion
        as={Button}
        change={{ motion: 'shake', watch: shares }}
        size="small"
        variant="tonal"
        label="Share"
        onClick={() => setShares((value) => value + 1)}
      />
    </div>
  );
}

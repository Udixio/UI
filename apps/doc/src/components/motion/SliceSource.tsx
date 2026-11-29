// The "Show source" control of a column of section 1/4 (spec §9.6): the source stays closed until it is asked for. The code is
// rendered by the page; this island only shows and hides the element with the id `controls`, which starts hidden.
import { useState } from 'react';
import { Button } from '@udixio/ui-react';

/** Opens and closes the source of a column: `controls` is the id of the element that holds the code. */
export function SliceSource({ controls }: { controls: string }) {
  const [open, setOpen] = useState(false);

  const toggle = () => {
    const source = document.getElementById(controls);
    if (!source) return;
    source.hidden = open;
    setOpen(!open);
  };

  return (
    <Button
      variant="text"
      size="small"
      label={open ? 'Hide source' : 'Show source'}
      aria-expanded={open}
      aria-controls={controls}
      onClick={toggle}
    />
  );
}

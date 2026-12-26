'use client';

import { useState } from 'react';
import {
  Button,
  Carousel,
  CarouselItem,
  Chips,
  Dialog,
  IconButton,
  Search,
  SideSheet,
  Snackbar,
  TextField,
  Toolbar,
  Tooltip,
} from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { iHome } from '@udixio/icons-rounded-400/home';
import { iSettings } from '@udixio/icons-rounded-400/settings';

/** The states that only an owner can put the components in: what opens, what is edited, and what is in error. */
export function InteractiveStates() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [followed, setFollowed] = useState(false);
  const [publications, setPublications] = useState(0);
  const [recipients, setRecipients] = useState([
    { id: 'ada', label: 'Ada' },
    { id: 'grace', label: 'Grace' },
  ]);

  return (
    <section
      aria-label="Interactive states"
      className="flex flex-col items-start gap-6"
    >
      <Button label="Before recipients" variant="text" />
      <Chips
        label="Recipients"
        items={recipients}
        onItemsChange={(items) => setRecipients(items as typeof recipients)}
      />
      <Button label="After recipients" variant="text" />

      <TextField label="Departure" name="departure" type="date" />
      <TextField
        label="Return"
        name="return"
        type="date"
        errorText="Choose a later date"
      />
      <TextField label="Email" name="email" errorText="Enter an email" />

      <Toolbar
        accessibleLabel="Text tools"
        maxVisible={2}
        actions={[
          { id: 'bold', label: 'Bold', icon: iAdd, toggleable: true },
          { id: 'italic', label: 'Italic', icon: iHome },
          { id: 'print', label: 'Print', icon: iSettings },
          { id: 'share', label: 'Share', icon: iSettings },
        ]}
      />
      <Search label="Search files">
        <div role="option" aria-selected={false} tabIndex={-1} className="p-4">
          Report
        </div>
        <div role="option" aria-selected={false} tabIndex={-1} className="p-4">
          Invoice
        </div>
      </Search>
      <Carousel aria-label="Articles" className="w-96">
        <CarouselItem>
          <div className="bg-surface-container p-6">
            <button type="button" onClick={() => setFollowed(true)}>
              {followed ? 'Followed' : 'Follow'}
            </button>
          </div>
        </CarouselItem>
        <CarouselItem>
          <div className="bg-surface-container p-6">Second article</div>
        </CarouselItem>
      </Carousel>
      <Tooltip
        variant="rich"
        title="Formats"
        text="Files are exported as CSV"
        buttons={{ label: 'Learn more' }}
      >
        <Button label="Export" variant="outlined" />
      </Tooltip>
      <IconButton label="Favourite" icon={iHome} toggleable defaultPressed />
      <Button
        label="Publish"
        loading={publications > 0}
        onClick={() => setPublications(publications + 1)}
      />
      <p>Publications: {publications}</p>
      <Button label="Saving" loading />

      <Button label="Delete file" onClick={() => setDialogOpen(true)} />
      <Dialog
        title="Delete the file?"
        supportingText="It cannot be restored."
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        actions={
          <Button
            variant="text"
            size="small"
            label="Keep"
            onClick={() => setDialogOpen(false)}
          />
        }
      />
      <Button label="Show filters" onClick={() => setSheetOpen(true)} />
      <SideSheet
        variant="modal"
        title="Filters"
        open={sheetOpen}
        onOpenChange={setSheetOpen}
      >
        <p className="p-4">Every filter</p>
      </SideSheet>
      <Button label="Send" onClick={() => setSnackbarOpen(true)} />
      <Snackbar
        message="Invitation sent"
        open={snackbarOpen}
        onOpenChange={setSnackbarOpen}
      />
    </section>
  );
}

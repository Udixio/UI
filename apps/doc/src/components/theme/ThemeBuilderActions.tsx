import { useState } from 'react';
import { useStore } from '@nanostores/react';
import { iCode } from '@udixio/icons-rounded-400/code';
import { iLink } from '@udixio/icons-rounded-400/link';
import { iRedo } from '@udixio/icons-rounded-400/redo';
import { iRestartAlt } from '@udixio/icons-rounded-400/restart_alt';
import { iUndo } from '@udixio/icons-rounded-400/undo';
import { Button, IconButton, Snackbar, Toolbar } from '@udixio/ui-react';
import { isSameThemeDraft } from '@/lib/theme-draft.ts';
import { themeConfigStore } from '@/stores/themeConfigStore.ts';
import {
  applyThemeDraft,
  redoTheme,
  siteThemeDraft,
  themeDraftOf,
  themeHistoryStore,
  themeShareUrl,
  undoTheme,
} from '@/stores/themeDraftStore.ts';
import { ThemeCodeDialog } from './ThemeCodeDialog';

const MESSAGE_DURATION = 5000;

/** What can be done with the theme being composed, always within reach at the bottom of the screen. */
export const ThemeBuilderActions = () => {
  const draft = themeDraftOf(useStore(themeConfigStore));
  const history = useStore(themeHistoryStore);
  const [codeOpen, setCodeOpen] = useState(false);
  const [messageOpen, setMessageOpen] = useState(false);
  const [message, setMessage] = useState('');

  const share = async () => {
    try {
      await navigator.clipboard.writeText(themeShareUrl(draft));
      setMessage('Link copied');
    } catch {
      setMessage('The link could not be copied');
    }
    setMessageOpen(true);
  };

  return (
    <>
      <Snackbar
        message={message}
        duration={MESSAGE_DURATION}
        open={messageOpen}
        onOpenChange={setMessageOpen}
        className="pointer-events-auto max-w-full"
      />
      <Toolbar
        variant="floating"
        accessibleLabel="Theme actions"
        className="pointer-events-auto bg-surface-container-highest"
      >
        <IconButton
          size="small"
          icon={iUndo}
          label="Undo"
          disabled={
            history.past.length === 0 &&
            isSameThemeDraft(draft, history.present)
          }
          onClick={undoTheme}
        />
        <IconButton
          size="small"
          icon={iRedo}
          label="Redo"
          disabled={history.future.length === 0}
          // A narrow screen keeps the room for the button that ends the work.
          className="max-[600px]:hidden"
          onClick={redoTheme}
        />
        <IconButton
          size="small"
          icon={iRestartAlt}
          label="Start over"
          disabled={isSameThemeDraft(draft, siteThemeDraft)}
          onClick={() => applyThemeDraft(siteThemeDraft)}
        />
        <IconButton
          size="small"
          icon={iLink}
          label="Copy a link to this theme"
          onClick={() => void share()}
        />
        <Button
          size="small"
          icon={iCode}
          label="Get the code"
          className="ms-1 whitespace-nowrap"
          onClick={() => setCodeOpen(true)}
        />
      </Toolbar>
      <ThemeCodeDialog
        draft={draft}
        open={codeOpen}
        onOpenChange={setCodeOpen}
      />
    </>
  );
};

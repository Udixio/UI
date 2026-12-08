// The React reading of the step 5c components fixture (spec §8, D11): one figure per component, with the control that opens, shows or
// hides it. Each figure is an island of the page; the page says what each one does under reduced motion. Not a documentation example.
import { useState, type ComponentType } from 'react';
import {
  Badge,
  Button,
  ContextMenu,
  Icon,
  MenuItem,
  ProgressIndicator,
  Snackbar,
} from '@udixio/ui-react';
import { iInbox } from '@udixio/icons-rounded-400/inbox';
import type { FixtureComponent } from '../../components/motion/step5-components';

function SnackbarFigure() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-start gap-4">
      <Button
        data-step5c-control
        size="small"
        variant="tonal"
        label={open ? 'Close the message' : 'Open the message'}
        onClick={() => setOpen((value) => !value)}
      />
      <Snackbar message="Draft saved" open={open} onOpenChange={setOpen} />
    </div>
  );
}

function BadgeFigure() {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-6">
      <Badge label={3} description="3 unread messages" visible={shown}>
        <Icon icon={iInbox} />
      </Badge>
      <Button
        data-step5c-control
        size="small"
        variant="tonal"
        label={shown ? 'Hide the badge' : 'Show the badge'}
        onClick={() => setShown((value) => !value)}
      />
    </div>
  );
}

function MenuFigure() {
  return (
    <ContextMenu
      accessibleLabel="Draft actions"
      trigger={
        <Button
          data-step5c-control
          size="small"
          variant="outlined"
          label="Open the menu"
        />
      }
    >
      <MenuItem label="Rename" />
      <MenuItem label="Duplicate" />
    </ContextMenu>
  );
}

function CircularProgressFigure() {
  const [shown, setShown] = useState(true);
  return (
    <div className="flex flex-col items-start gap-4">
      <Button
        data-step5c-control
        size="small"
        variant="tonal"
        label={shown ? 'Hide the spinner' : 'Show the spinner'}
        onClick={() => setShown((value) => !value)}
      />
      {shown && (
        <ProgressIndicator
          variant="circular-indeterminate"
          aria-label="Loading"
        />
      )}
    </div>
  );
}

function LinearProgressFigure() {
  const [shown, setShown] = useState(true);
  return (
    <div className="flex w-48 flex-col items-start gap-4">
      <Button
        data-step5c-control
        size="small"
        variant="tonal"
        label={shown ? 'Hide the bar' : 'Show the bar'}
        onClick={() => setShown((value) => !value)}
      />
      {shown && (
        <ProgressIndicator
          variant="linear-indeterminate"
          aria-label="Loading"
          className="w-full"
        />
      )}
    </div>
  );
}

const FIGURES: Record<FixtureComponent, ComponentType> = {
  snackbar: SnackbarFigure,
  badge: BadgeFigure,
  menu: MenuFigure,
  'circular-progress': CircularProgressFigure,
  'linear-progress': LinearProgressFigure,
};

export function MotionFixtureStep5ComponentsReact({
  component,
}: {
  component: FixtureComponent;
}) {
  const Figure = FIGURES[component];
  return <Figure />;
}

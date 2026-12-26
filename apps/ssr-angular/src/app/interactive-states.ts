import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { iHome } from '@udixio/icons-rounded-400/home';
import { iSettings } from '@udixio/icons-rounded-400/settings';
import {
  Button,
  Carousel,
  CarouselItem,
  Chips,
  Dialog,
  DialogActions,
  IconButton,
  Search,
  SideSheet,
  Snackbar,
  TextField,
  Toolbar,
  Tooltip,
} from '@udixio/ui-angular';

/** The states that only an owner can put the components in: what opens, what is edited, and what is in error. */
@Component({
  selector: 'app-interactive-states',
  imports: [
    Button,
    Carousel,
    CarouselItem,
    Chips,
    Dialog,
    DialogActions,
    IconButton,
    Search,
    SideSheet,
    Snackbar,
    TextField,
    Toolbar,
    Tooltip,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './interactive-states.html',
})
export class InteractiveStates {
  protected readonly iHome = iHome;
  protected readonly dialogOpen = signal(false);
  protected readonly sheetOpen = signal(false);
  protected readonly snackbarOpen = signal(false);
  protected readonly followed = signal(false);
  protected readonly publications = signal(0);
  protected readonly recipients = signal([
    { id: 'ada', label: 'Ada' },
    { id: 'grace', label: 'Grace' },
  ]);
  protected readonly tools = [
    { id: 'bold', label: 'Bold', icon: iAdd, toggleable: true },
    { id: 'italic', label: 'Italic', icon: iHome },
    { id: 'print', label: 'Print', icon: iSettings },
    { id: 'share', label: 'Share', icon: iSettings },
  ];
  protected readonly learnMore = { label: 'Learn more' };
}

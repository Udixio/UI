import {
  ChangeDetectionStrategy,
  Component,
  inject,
  makeStateKey,
  PendingTasks,
  PLATFORM_ID,
  signal,
  TransferState,
} from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { iHome } from '@udixio/icons-rounded-400/home';
import { iSettings } from '@udixio/icons-rounded-400/settings';
import * as udixio from '@udixio/ui-angular';
import themeConfig from '../../theme.config';
import { InteractiveStates } from './interactive-states';

@Component({
  selector: 'app-root',
  imports: [
    InteractiveStates,
    udixio.Badge,
    udixio.Button,
    udixio.Card,
    udixio.Carousel,
    udixio.CarouselItem,
    udixio.Checkbox,
    udixio.Chip,
    udixio.Chips,
    udixio.ContextMenu,
    udixio.DatePicker,
    udixio.Dialog,
    udixio.Divider,
    udixio.Fab,
    udixio.FabMenu,
    udixio.Icon,
    udixio.IconButton,
    udixio.Menu,
    udixio.MenuGroup,
    udixio.MenuHeadline,
    udixio.MenuItem,
    udixio.MenuSubmenu,
    udixio.Motion,
    udixio.NavigationRail,
    udixio.NavigationRailItem,
    udixio.NavigationRailSection,
    udixio.ProgressIndicator,
    udixio.Radio,
    udixio.RadioGroup,
    udixio.Search,
    udixio.Select,
    udixio.SideSheet,
    udixio.Slider,
    udixio.Snackbar,
    udixio.SplitButton,
    udixio.Switch,
    udixio.Tab,
    udixio.TabGroup,
    udixio.TabPanel,
    udixio.TabPanels,
    udixio.Tabs,
    udixio.TextField,
    udixio.ThemeProvider,
    udixio.Toolbar,
    udixio.Tooltip,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
})
export class App {
  protected readonly iAdd = iAdd;
  protected readonly iHome = iHome;
  protected readonly iSettings = iSettings;
  protected readonly date = new Date(2024, 5, 1);
  protected readonly media = [
    { id: 'videos', label: 'Videos' },
    { id: 'music', label: 'Music' },
  ];
  protected readonly countries = [
    { value: 'fr', label: 'France' },
    { value: 'separation', type: 'divider' as const },
    { value: 'jp', label: 'Japan' },
  ];
  protected readonly languages = [
    { value: 'en', label: 'English' },
    { value: 'es', label: 'Spanish' },
  ];
  protected readonly downloadActions = [
    { id: 'csv', label: 'Download as CSV' },
  ];
  protected readonly createActions = [
    { id: 'document', label: 'New document' },
    { id: 'folder', label: 'New folder' },
  ];

  protected readonly themeConfig = themeConfig;
  protected readonly themeCss = signal<string | undefined>(undefined);

  // The server generates the theme's CSS, and the browser takes it from the page to hydrate the same markup.
  constructor() {
    const key = makeStateKey<string>('theme-css');
    const state = inject(TransferState);
    if (isPlatformServer(inject(PLATFORM_ID))) {
      inject(PendingTasks).run(async () => {
        const css = await udixio.generateThemeCss(themeConfig);
        state.set(key, css);
        this.themeCss.set(css);
      });
    } else {
      this.themeCss.set(state.get(key, undefined));
    }
  }
}

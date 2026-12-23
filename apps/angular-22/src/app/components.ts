import { Component } from '@angular/core';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { iHome } from '@udixio/icons-rounded-400/home';
import { iSettings } from '@udixio/icons-rounded-400/settings';
import * as udixio from '@udixio/ui-angular';
import themeConfig from '../../theme.config';

/** Every component of the package, on one page. */
@Component({
  selector: 'app-components',
  imports: [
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
    udixio.Search,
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
  templateUrl: './components.html',
})
export class Components {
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
    { value: 'jp', label: 'Japan' },
  ];
  protected readonly downloadActions = [
    { id: 'csv', label: 'Download as CSV' },
  ];
  protected readonly createActions = [
    { id: 'document', label: 'New document' },
    { id: 'folder', label: 'New folder' },
  ];

  protected readonly themeConfig = themeConfig;
}

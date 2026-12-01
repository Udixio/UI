import { createRef, type ComponentProps } from 'react';
import { press as mainPress } from '@udixio/motion';
// @ts-expect-error press is not a core export: it is the motion's, from its main entry (spec §3.6)
import type { press as corePress } from '@udixio/core';
// @ts-expect-error press is not a states-entry export: it is the motion's, from its main entry (spec §3.6)
import type { press as statesPress } from '@udixio/motion/states';
import {
  AnchorPositioner,
  Divider,
  Chip,
  NavigationRail,
  TabPanels,
  Menu,
  Badge,
  Switch,
  Button,
  CarouselItem,
  Checkbox,
  FabMenu,
  Carousel,
  Fab,
  IconButton,
  MenuGroup,
  MenuHeadline,
  MenuItem,
  Snackbar,
  Toolbar,
  ContextMenu,
  DatePicker,
  ProgressIndicator,
  SideSheet,
  Slider,
  SplitButton,
  MenuSubmenu,
  NavigationRailItem,
  NavigationRailSection,
  Search,
  Tabs,
  TabPanel,
  TabGroup,
  StateLayer,
  TextField,
  Card,
  Chips,
  Tab,
  Tooltip,
  Motion,
  useMotion,
  type MotionControls,
} from '../lib/index.js';
import { describe, expect, it } from 'vitest';

// Type-only checks, in the form of the package's other type specs: `tsc` reads each `@ts-expect-error` line, and the
// case passes only when the line fails to compile. The function is never called.
function typeChecks() {
  // T4: the props of Motion.
  const hover = <Motion hover="dip" />;
  const pressed = <Motion as={Button} press="dip" label="Save" />;
  const link = <Motion as="a" href="/" hover="lift" />;
  const named = <Motion name="reflow" hover="lift" />;
  const ended = <Motion onMotionEnd={(event) => event.detail.outcome} />;
  // @ts-expect-error a hover is a motion, not a number
  const badHover = <Motion hover={5} />;
  // @ts-expect-error an attribute the element does not take
  const badAttribute = <Motion as="a" hrf="/" />;
  // @ts-expect-error the outcome is known at the end, not at the start
  const badStart = <Motion onMotionStart={(event) => event.detail.outcome} />;

  // T5: the object form of useMotion, and the form that takes a source first.
  const object = useMotion({ presence: 'rise', present: true });
  const objectRef: typeof object.ref = object.ref;
  const objectMounted: boolean = object.mounted;
  const objectBinding: MotionControls['binding'] = object.binding;
  const source = useMotion('fade', { present: true });
  // @ts-expect-error the object form takes its triggers in one argument
  const misplaced = useMotion({ presence: 'rise' }, { present: true });

  // T6: a native attribute of each component still passes through `as`, with a trigger present. A component that requires props
  // is given them as a typed object of the props it requires (`Pick` of its `ComponentProps`): a spread of all its props would
  // bring its own `step`, which `Motion` passes on as any prop, and the case would not compile for another reason.
  const anchorPositionerProps: Pick<
    ComponentProps<typeof AnchorPositioner>,
    'anchorRef' | 'children'
  > = {
    anchorRef: createRef<HTMLElement>(),
    children: 'anchored',
  };
  const contextMenuProps: Pick<
    ComponentProps<typeof ContextMenu>,
    'trigger'
  > = {
    trigger: <span>Open</span>,
  };
  const fabMenuProps: Pick<
    ComponentProps<typeof FabMenu>,
    'label' | 'icon' | 'actions'
  > = {
    label: 'Actions',
    icon: 'add',
    actions: [],
  };
  const fabProps: Pick<ComponentProps<typeof Fab>, 'label' | 'icon'> = {
    label: 'Add',
    icon: 'add',
  };
  const iconButtonProps: Pick<
    ComponentProps<typeof IconButton>,
    'label' | 'icon'
  > = {
    label: 'Close',
    icon: 'close',
  };
  const menuHeadlineProps: Pick<
    ComponentProps<typeof MenuHeadline>,
    'label'
  > = {
    label: 'Headline',
  };
  const snackbarProps: Pick<ComponentProps<typeof Snackbar>, 'message'> = {
    message: 'Saved',
  };
  const menuSubmenuProps: Pick<ComponentProps<typeof MenuSubmenu>, 'label'> = {
    label: 'Submenu',
  };
  const navigationRailItemProps: Pick<
    ComponentProps<typeof NavigationRailItem>,
    'icon' | 'iconSelected'
  > = {
    icon: 'home',
    iconSelected: 'home',
  };
  const navigationRailSectionProps: Pick<
    ComponentProps<typeof NavigationRailSection>,
    'label' | 'isExtended'
  > = {
    label: 'Section',
    isExtended: true,
  };
  const searchProps: Pick<ComponentProps<typeof Search>, 'label'> = {
    label: 'Search',
  };
  const splitButtonProps: Pick<
    ComponentProps<typeof SplitButton>,
    'actions' | 'menuLabel'
  > = {
    actions: [],
    menuLabel: 'More',
  };
  const stateLayerProps: Pick<
    ComponentProps<typeof StateLayer>,
    'colorName'
  > = {
    colorName: 'primary',
  };
  const textFieldProps: Pick<ComponentProps<typeof TextField>, 'label'> = {
    label: 'Name',
  };

  const t6AnchorPositioner = (
    <Motion
      as={AnchorPositioner}
      className="case"
      {...anchorPositionerProps}
      hover="lift"
    />
  );
  const t6Divider = <Motion as={Divider} className="case" hover="lift" />;
  const t6Chip = <Motion as={Chip} className="case" hover="lift" />;
  const t6NavigationRail = (
    <Motion as={NavigationRail} className="case" hover="lift" />
  );
  const t6TabPanels = <Motion as={TabPanels} className="case" hover="lift" />;
  const t6Menu = <Motion as={Menu} className="case" hover="lift" />;
  const t6Badge = <Motion as={Badge} className="case" hover="lift" />;
  const t6Switch = <Motion as={Switch} className="case" hover="lift" />;
  const t6Button = <Motion as={Button} className="case" hover="lift" />;
  const t6CarouselItem = (
    <Motion as={CarouselItem} className="case" hover="lift" />
  );
  const t6Checkbox = <Motion as={Checkbox} className="case" hover="lift" />;
  const t6FabMenu = (
    <Motion as={FabMenu} className="case" {...fabMenuProps} hover="lift" />
  );
  const t6Carousel = <Motion as={Carousel} className="case" hover="lift" />;
  const t6Fab = <Motion as={Fab} className="case" {...fabProps} hover="lift" />;
  const t6IconButton = (
    <Motion
      as={IconButton}
      className="case"
      {...iconButtonProps}
      hover="lift"
    />
  );
  const t6MenuGroup = <Motion as={MenuGroup} className="case" hover="lift" />;
  const t6MenuHeadline = (
    <Motion
      as={MenuHeadline}
      className="case"
      {...menuHeadlineProps}
      hover="lift"
    />
  );
  const t6MenuItem = <Motion as={MenuItem} className="case" hover="lift" />;
  const t6Snackbar = (
    <Motion as={Snackbar} className="case" {...snackbarProps} hover="lift" />
  );
  const t6Toolbar = <Motion as={Toolbar} className="case" hover="lift" />;
  const t6ContextMenu = (
    <Motion
      as={ContextMenu}
      className="case"
      {...contextMenuProps}
      hover="lift"
    />
  );
  const t6DatePicker = <Motion as={DatePicker} className="case" hover="lift" />;
  const t6ProgressIndicator = (
    <Motion as={ProgressIndicator} className="case" hover="lift" />
  );
  const t6SideSheet = <Motion as={SideSheet} className="case" hover="lift" />;
  const t6Slider = <Motion as={Slider} className="case" hover="lift" />;
  const t6SplitButton = (
    <Motion
      as={SplitButton}
      className="case"
      {...splitButtonProps}
      hover="lift"
    />
  );
  const t6MenuSubmenu = (
    <Motion
      as={MenuSubmenu}
      className="case"
      {...menuSubmenuProps}
      hover="lift"
    />
  );
  const t6NavigationRailItem = (
    <Motion
      as={NavigationRailItem}
      className="case"
      {...navigationRailItemProps}
      hover="lift"
    />
  );
  const t6NavigationRailSection = (
    <Motion
      as={NavigationRailSection}
      {...navigationRailSectionProps}
      hover="lift"
    />
  );
  const t6Search = (
    <Motion as={Search} className="case" {...searchProps} hover="lift" />
  );
  const t6Tabs = <Motion as={Tabs} className="case" hover="lift" />;
  const t6TabPanel = <Motion as={TabPanel} className="case" hover="lift" />;
  const t6TabGroup = <Motion as={TabGroup} className="case" hover="lift" />;
  const t6StateLayer = (
    <Motion
      as={StateLayer}
      className="case"
      {...stateLayerProps}
      hover="lift"
    />
  );
  const t6TextField = (
    <Motion as={TextField} className="case" {...textFieldProps} hover="lift" />
  );
  const t6Card = <Motion as={Card} className="case" hover="lift" />;
  const t6Chips = <Motion as={Chips} className="case" hover="lift" />;
  const t6Tab = <Motion as={Tab} className="case" hover="lift" />;
  const t6Tooltip = <Motion as={Tooltip} className="case" hover="lift" />;
  const t6Cases = [
    t6AnchorPositioner,
    t6Divider,
    t6Chip,
    t6NavigationRail,
    t6TabPanels,
    t6Menu,
    t6Badge,
    t6Switch,
    t6Button,
    t6CarouselItem,
    t6Checkbox,
    t6FabMenu,
    t6Carousel,
    t6Fab,
    t6IconButton,
    t6MenuGroup,
    t6MenuHeadline,
    t6MenuItem,
    t6Snackbar,
    t6Toolbar,
    t6ContextMenu,
    t6DatePicker,
    t6ProgressIndicator,
    t6SideSheet,
    t6Slider,
    t6SplitButton,
    t6MenuSubmenu,
    t6NavigationRailItem,
    t6NavigationRailSection,
    t6Search,
    t6Tabs,
    t6TabPanel,
    t6TabGroup,
    t6StateLayer,
    t6TextField,
    t6Card,
    t6Chips,
    t6Tab,
    t6Tooltip,
  ];

  return [
    hover,
    pressed,
    link,
    named,
    ended,
    badHover,
    badAttribute,
    badStart,
    objectRef,
    objectMounted,
    objectBinding,
    source,
    misplaced,
    t6Cases,
  ];
}

describe('Motion types', () => {
  it('compile as the checks of the design say', () => {
    expect(typeChecks).toBeTypeOf('function');
    expect(mainPress).toBeTypeOf('function');
  });
});

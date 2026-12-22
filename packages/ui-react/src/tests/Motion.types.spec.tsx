import {
  createRef,
  type ComponentProps,
  type JSXElementConstructor,
} from 'react';
import { press as mainPress } from '@udixio/motion';
// @ts-expect-error press is not a core export: it is the motion's, from its main entry (spec §3.6)
import type { press as corePress } from '@udixio/core';
// @ts-expect-error press is not a states-entry export: it is the motion's, from its main entry (spec §3.6)
import type { press as statesPress } from '@udixio/motion/states';
import {
  type MotionOwnProps,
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
  Dialog,
  Radio,
  RadioGroup,
  Select,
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

// T7: no own prop of Motion hides a prop of a component given through as. A case compiles only when the clash is none, but
// for the props listed as allowed: `name` is the motion's own (Motion's limitations), so a component's `name` is set through a ref.
type NoOwnClash<
  C extends JSXElementConstructor<any>,
  Allowed extends string = never,
> = [
  Exclude<Extract<keyof MotionOwnProps, keyof ComponentProps<C>>, Allowed>,
] extends [never]
  ? true
  : false;

// Type-only checks, in the form of the package's other type specs: `tsc` reads each `@ts-expect-error` line, and the
// case passes only when the line fails to compile. The function is never called; its name makes it a hook for the hook rules.
function useTypeChecks() {
  // T4: the props of Motion.
  const hover = <Motion hover="dip" />;
  const pressed = <Motion as={Button} press="dip" label="Save" />;
  const link = <Motion as="a" href="/" hover="lift" />;
  // @ts-expect-error `name` is not a prop: a motion is a trigger, such as `presence` or `hover`
  const named = <Motion name="reflow" hover="lift" />;
  // @ts-expect-error `settled` is not a prop: the presence takes `enterOnAttach: false`
  const settled = <Motion settled hover="lift" />;
  // @ts-expect-error `paused` is not a prop: the loop takes it, as `looping={{ motion, paused }}`
  const paused = <Motion paused hover="lift" />;
  // @ts-expect-error `restoreFocus` is not a prop: a swipe takes `gestureRestoreFocus`, and an exit takes `presence={{ restoreFocus }}`
  const topRestoreFocus = <Motion restoreFocus={false} />;
  // T4b: where a swipe of the gesture sends focus: an element, a function that gives one, or false.
  const gestureFocus = (
    <Motion gesture="drag-card" gestureRestoreFocus={document.body} />
  );
  const gestureFocusFn = (
    <Motion gesture="drag-card" gestureRestoreFocus={() => document.body} />
  );
  const gestureFocusOff = (
    <Motion gesture="drag-card" gestureRestoreFocus={false} />
  );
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
  // @ts-expect-error the source form is gone: useMotion takes its triggers in one object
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

  const dialogProps: Pick<ComponentProps<typeof Dialog>, 'title'> = {
    title: 'Dialog',
  };
  const radioProps: Pick<ComponentProps<typeof Radio>, 'value'> = {
    value: 'option',
  };
  const selectProps: Pick<
    ComponentProps<typeof Select>,
    'label' | 'options'
  > = {
    label: 'Country',
    options: [],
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
  const t6Dialog = (
    <Motion as={Dialog} className="case" {...dialogProps} hover="lift" />
  );
  const t6Radio = (
    <Motion as={Radio} className="case" {...radioProps} hover="lift" />
  );
  const t6RadioGroup = <Motion as={RadioGroup} className="case" hover="lift" />;
  const t6Select = (
    <Motion as={Select} className="case" {...selectProps} hover="lift" />
  );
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
    t6Dialog,
    t6Radio,
    t6RadioGroup,
    t6Select,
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

  // T7: the props of the triggers and the target of step 5a.
  const changed = <Motion change={{ motion: 'lift', watch: 1 }} />;
  const viewed = (
    <Motion inView={{ motion: 'lift', once: true, margin: '0px' }} />
  );
  const focused = <Motion focus={{ motion: 'lift', within: true }} />;
  const pointed = <Motion pointer={{ motion: 'lift', axis: 'x' }} />;
  const looping = <Motion looping={{ motion: 'lift', paused: false }} />;
  const flight = (
    <Motion layout={{ timing: { duration: 200, easing: 'linear' } }} />
  );
  const stateful = <Motion state="a" states={{ a: 'lift', b: undefined }} />;
  const targeted = (
    <Motion stagger={{ step: 'tight', origin: 'center' }} split="words" />
  );
  const bareLoop = <Motion looping="spin" />;
  const badLoop = (
    // @ts-expect-error a loop is its motion, or its motion with paused: the essential option is removed and refused
    <Motion looping={{ motion: 'spin', essential: 'shows the recording' }} />
  );
  // @ts-expect-error a stagger step is tight, normal or loose
  const badStep = <Motion stagger="slow" />;
  // @ts-expect-error a split is by chars, words or lines
  const badSplit = <Motion split="letters" />;
  const replayed = createRef<MotionControls>();
  const replay = replayed.current?.play({ trigger: 'change' });
  const t7AnchorPositioner: NoOwnClash<typeof AnchorPositioner> = true;
  const t7Divider: NoOwnClash<typeof Divider> = true;
  const t7Chip: NoOwnClash<typeof Chip> = true;
  const t7NavigationRail: NoOwnClash<typeof NavigationRail> = true;
  const t7TabPanels: NoOwnClash<typeof TabPanels> = true;
  const t7Menu: NoOwnClash<typeof Menu> = true;
  const t7Badge: NoOwnClash<typeof Badge> = true;
  const t7Switch: NoOwnClash<typeof Switch> = true;
  const t7Button: NoOwnClash<typeof Button> = true;
  const t7CarouselItem: NoOwnClash<typeof CarouselItem> = true;
  const t7Checkbox: NoOwnClash<typeof Checkbox, 'name'> = true;
  const t7Dialog: NoOwnClash<typeof Dialog> = true;
  const t7Radio: NoOwnClash<typeof Radio> = true;
  const t7RadioGroup: NoOwnClash<typeof RadioGroup, 'name'> = true;
  const t7Select: NoOwnClash<typeof Select, 'name'> = true;
  const t7FabMenu: NoOwnClash<typeof FabMenu> = true;
  const t7Carousel: NoOwnClash<typeof Carousel> = true;
  const t7Fab: NoOwnClash<typeof Fab> = true;
  const t7IconButton: NoOwnClash<typeof IconButton> = true;
  const t7MenuGroup: NoOwnClash<typeof MenuGroup> = true;
  const t7MenuHeadline: NoOwnClash<typeof MenuHeadline> = true;
  const t7MenuItem: NoOwnClash<typeof MenuItem> = true;
  const t7Snackbar: NoOwnClash<typeof Snackbar> = true;
  const t7Toolbar: NoOwnClash<typeof Toolbar> = true;
  const t7ContextMenu: NoOwnClash<typeof ContextMenu> = true;
  const t7DatePicker: NoOwnClash<typeof DatePicker> = true;
  const t7ProgressIndicator: NoOwnClash<typeof ProgressIndicator> = true;
  const t7SideSheet: NoOwnClash<typeof SideSheet> = true;
  const t7Slider: NoOwnClash<typeof Slider, 'name'> = true;
  const t7SplitButton: NoOwnClash<typeof SplitButton> = true;
  const t7MenuSubmenu: NoOwnClash<typeof MenuSubmenu> = true;
  const t7NavigationRailItem: NoOwnClash<typeof NavigationRailItem> = true;
  const t7NavigationRailSection: NoOwnClash<typeof NavigationRailSection> =
    true;
  const t7Search: NoOwnClash<typeof Search, 'name'> = true;
  const t7Tabs: NoOwnClash<typeof Tabs> = true;
  const t7TabPanel: NoOwnClash<typeof TabPanel> = true;
  const t7TabGroup: NoOwnClash<typeof TabGroup> = true;
  const t7StateLayer: NoOwnClash<typeof StateLayer> = true;
  const t7TextField: NoOwnClash<typeof TextField, 'name'> = true;
  const t7Card: NoOwnClash<typeof Card> = true;
  const t7Chips: NoOwnClash<typeof Chips> = true;
  const t7Tab: NoOwnClash<typeof Tab> = true;
  const t7Tooltip: NoOwnClash<typeof Tooltip> = true;

  return [
    hover,
    pressed,
    link,
    named,
    ended,
    gestureFocus,
    gestureFocusFn,
    gestureFocusOff,
    badHover,
    badAttribute,
    badStart,
    objectRef,
    objectMounted,
    objectBinding,
    source,
    misplaced,
    t6Cases,
    changed,
    viewed,
    focused,
    pointed,
    looping,
    flight,
    stateful,
    targeted,
    bareLoop,
    badLoop,
    badStep,
    badSplit,
    replay,
    [
      t7AnchorPositioner,
      t7Divider,
      t7Chip,
      t7NavigationRail,
      t7TabPanels,
      t7Menu,
      t7Badge,
      t7Switch,
      t7Button,
      t7CarouselItem,
      t7Checkbox,
      t7Dialog,
      t7Radio,
      t7RadioGroup,
      t7Select,
      t7FabMenu,
      t7Carousel,
      t7Fab,
      t7IconButton,
      t7MenuGroup,
      t7MenuHeadline,
      t7MenuItem,
      t7Snackbar,
      t7Toolbar,
      t7ContextMenu,
      t7DatePicker,
      t7ProgressIndicator,
      t7SideSheet,
      t7Slider,
      t7SplitButton,
      t7MenuSubmenu,
      t7NavigationRailItem,
      t7NavigationRailSection,
      t7Search,
      t7Tabs,
      t7TabPanel,
      t7TabGroup,
      t7StateLayer,
      t7TextField,
      t7Card,
      t7Chips,
      t7Tab,
      t7Tooltip,
    ],
  ];
}

describe('Motion types', () => {
  it('compile as the checks of the design say', () => {
    expect(useTypeChecks).toBeTypeOf('function');
    expect(mainPress).toBeTypeOf('function');
  });
});

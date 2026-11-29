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

  // T6: a native attribute of each component still passes through `as`, with a trigger present.
  const t6AnchorPositioner = (
    <Motion as={AnchorPositioner} className="case" hover="lift" />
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
  const t6FabMenu = <Motion as={FabMenu} className="case" hover="lift" />;
  const t6Carousel = <Motion as={Carousel} className="case" hover="lift" />;
  const t6Fab = <Motion as={Fab} className="case" hover="lift" />;
  const t6IconButton = <Motion as={IconButton} className="case" hover="lift" />;
  const t6MenuGroup = <Motion as={MenuGroup} className="case" hover="lift" />;
  const t6MenuHeadline = (
    <Motion as={MenuHeadline} className="case" hover="lift" />
  );
  const t6MenuItem = <Motion as={MenuItem} className="case" hover="lift" />;
  const t6Snackbar = <Motion as={Snackbar} className="case" hover="lift" />;
  const t6Toolbar = <Motion as={Toolbar} className="case" hover="lift" />;
  const t6ContextMenu = (
    <Motion as={ContextMenu} className="case" hover="lift" />
  );
  const t6DatePicker = <Motion as={DatePicker} className="case" hover="lift" />;
  const t6ProgressIndicator = (
    <Motion as={ProgressIndicator} className="case" hover="lift" />
  );
  const t6SideSheet = <Motion as={SideSheet} className="case" hover="lift" />;
  const t6Slider = <Motion as={Slider} className="case" hover="lift" />;
  const t6SplitButton = (
    <Motion as={SplitButton} className="case" hover="lift" />
  );
  const t6MenuSubmenu = (
    <Motion as={MenuSubmenu} className="case" hover="lift" />
  );
  const t6NavigationRailItem = (
    <Motion as={NavigationRailItem} className="case" hover="lift" />
  );
  const t6NavigationRailSection = (
    <Motion as={NavigationRailSection} className="case" hover="lift" />
  );
  const t6Search = <Motion as={Search} className="case" hover="lift" />;
  const t6Tabs = <Motion as={Tabs} className="case" hover="lift" />;
  const t6TabPanel = <Motion as={TabPanel} className="case" hover="lift" />;
  const t6TabGroup = <Motion as={TabGroup} className="case" hover="lift" />;
  const t6StateLayer = <Motion as={StateLayer} className="case" hover="lift" />;
  const t6TextField = <Motion as={TextField} className="case" hover="lift" />;
  const t6Card = <Motion as={Card} className="case" hover="lift" />;
  const t6Chips = <Motion as={Chips} className="case" hover="lift" />;
  const t6Tab = <Motion as={Tab} className="case" hover="lift" />;
  const t6Tooltip = <Motion as={Tooltip} className="case" hover="lift" />;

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
  ];
}

describe('Motion types', () => {
  it('compile as the checks of the design say', () => {
    expect(typeChecks).toBeTypeOf('function');
  });
});

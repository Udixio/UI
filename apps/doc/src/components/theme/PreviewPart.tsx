import {
  type CSSProperties,
  type ReactNode,
  useId,
  useMemo,
  useRef,
} from 'react';
import { createPortal } from 'react-dom';
import { Card, Tooltip } from '@udixio/ui-react';
import type { ThemeDraft } from '@/lib/theme-draft.ts';
import { fontOverrides } from '@/lib/theme-fonts.ts';
import type { Box } from '@/lib/theme-marks.ts';
import { readableName, roleGroupsOf, roleVariable } from '@/lib/theme-roles.ts';
import { usePartCard } from './usePartCard.ts';
import { PART_ATTRIBUTE, type ThemeSpot } from './useThemeSpot.ts';

/** The colour of what is there, then the style of a text or the name of the component: one name a line, as people read them. */
const SpotNames = ({
  spot: { component, role, textStyle },
}: {
  spot: ThemeSpot;
}) => {
  const name = textStyle ?? component?.getAttribute(PART_ATTRIBUTE);
  return (
    role && (
      <div className="flex items-center gap-2.5">
        <span
          className="size-6 shrink-0 rounded-full border border-outline-variant"
          style={{ backgroundColor: `var(${roleVariable(role)})` }}
        />
        <div>
          <p className="text-label-large text-on-surface">
            {readableName(role)}
          </p>
          {name && (
            <p className="text-body-medium text-on-surface-variant">
              {readableName(name)}
            </p>
          )}
        </div>
      </div>
    )
  );
};

/** Outlines what the card speaks of, without a change to it. */
const SpotFrame = ({ frame: { radius, ...place } }: { frame: Box }) => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute rounded-sm outline-2 outline-offset-3 outline-on-surface/60"
    style={{ ...place, ...(radius && { borderRadius: radius }) }}
  />
);

/** A preview in one mode, and the card that names what is under the pointer: its colour, and its text style or its component. */
export const PreviewScene = ({
  mode,
  theme: { fonts, ownPalettes },
  children,
}: {
  mode: 'light' | 'dark';
  theme: Pick<ThemeDraft, 'fonts' | 'ownPalettes'>;
  children: ReactNode;
}) => {
  const cardId = useId();
  const sceneRef = useRef<HTMLDivElement>(null);
  /** The corner of the window: the card is carried from there to the mouse. */
  const cornerRef = useRef<HTMLSpanElement>(null);
  const roles = useMemo(
    () => roleGroupsOf(ownPalettes).flatMap((group) => group.roles),
    [ownPalettes],
  );
  const { spot, isOpen, isByPointer, onOpenChange, previewHandlers } =
    usePartCard(cardId, sceneRef, roles);
  const part = spot?.part ?? null;
  const partRef = useMemo(() => ({ current: part }), [part]);

  return (
    <div
      ref={sceneRef}
      role="group"
      aria-label={`Preview in ${mode} mode`}
      className={`@container/scene relative min-w-0 rounded-[36px] border border-outline-variant bg-surface p-3 text-on-surface ${mode}`}
      style={fontOverrides(fonts)}
      {...previewHandlers}
    >
      {children}
      {isOpen && spot?.frame && <SpotFrame frame={spot.frame} />}
      {createPortal(
        <span ref={cornerRef} className="fixed top-0 left-0" />,
        document.body,
      )}
      <Tooltip
        id={cardId}
        variant="rich"
        targetRef={sceneRef}
        anchorRef={isByPointer ? cornerRef : partRef}
        position={isByPointer ? 'bottom-right' : 'auto'}
        // The focus is followed by the preview, for the keyboard alone, and it is the focused control that the card describes.
        trigger="hover"
        describeTarget={false}
        openDelay={150}
        closeDelay={100}
        open={isOpen}
        onOpenChange={onOpenChange}
        // In the colours of the preview, told apart from the parts it passes over, and never in the way of the mouse.
        className={() => ({
          toolTip: `${mode} pointer-events-none m-0 bg-surface-container-highest`,
          container: 'px-3 py-2',
        })}
        content={spot && <SpotNames spot={spot} />}
      />
    </div>
  );
};

/** A live component of the preview, by its name. */
export const PreviewPart = ({
  component,
  className = 'w-fit',
  children,
}: {
  component: string;
  className?: string;
  children: ReactNode;
}) => (
  <div
    {...{ [PART_ATTRIBUTE]: component }}
    className={`max-w-full ${className}`}
  >
    {children}
  </div>
);

/** A card of the preview. The keyboard reaches it before what it holds. */
export const PreviewCard = ({
  label,
  className,
  style,
  children,
}: {
  label: string;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) => (
  <Card
    variant="filled"
    {...{ [PART_ATTRIBUTE]: 'Card' }}
    role="group"
    aria-label={label}
    tabIndex={0}
    className={`relative rounded-[28px] p-5 focus-visible:outline-2 focus-visible:outline-on-surface ${className}`}
    style={style}
  >
    {children}
  </Card>
);

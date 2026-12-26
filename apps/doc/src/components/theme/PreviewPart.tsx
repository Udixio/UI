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
import { PART_ATTRIBUTE } from '@/lib/theme-keys.ts';
import { roleGroupsOf, roleVariable } from '@/lib/theme-roles.ts';
import { PART_OUTLINE_CLASSES, usePartCard } from './usePartCard.ts';
import type { ThemeSpot } from './useThemeSpot.ts';

const Swatch = ({ role, className }: { role: string; className: string }) => (
  <span
    className={`shrink-0 rounded-full border border-outline-variant ${className}`}
    style={{ backgroundColor: `var(${roleVariable(role)})` }}
  />
);

/** The one colour that is there, then, on a part, its component with its other colours. */
const SpotNames = ({ spot: { part, ground, others } }: { spot: ThemeSpot }) => (
  <>
    {ground && (
      <p className="flex items-center gap-2.5 text-title-medium text-on-surface">
        <Swatch role={ground} className="size-7" />
        {ground}
      </p>
    )}
    {part && (
      <div className="mt-2 text-body-small text-on-surface-variant">
        <p className="text-label-medium">{part.getAttribute(PART_ATTRIBUTE)}</p>
        <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
          {others.map((role) => (
            <li key={role} className="flex items-center gap-1.5">
              <Swatch role={role} className="size-2.5" />
              {role}
            </li>
          ))}
        </ul>
      </div>
    )}
  </>
);

/** A preview in one mode, and the card that names the colour and the component under the pointer. */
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
      className={`@container/scene min-w-0 rounded-[36px] border border-outline-variant bg-surface p-3 text-on-surface ${mode}`}
      style={fontOverrides(fonts)}
      {...previewHandlers}
    >
      {children}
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
          toolTip: `${mode} pointer-events-none m-0 max-w-72 bg-surface-container-highest`,
          container: 'px-3 py-2.5',
        })}
        content={spot && <SpotNames spot={spot} />}
      />
    </div>
  );
};

/** A live component of the preview, by its name. */
export const PreviewPart = ({
  component,
  className = 'w-fit rounded-lg',
  children,
}: {
  component: string;
  className?: string;
  children: ReactNode;
}) => (
  <div
    {...{ [PART_ATTRIBUTE]: component }}
    className={`max-w-full ${PART_OUTLINE_CLASSES} ${className}`}
  >
    {children}
  </div>
);

/** A card of the preview. The keyboard reaches it before what it holds. */
export const PreviewCard = ({
  label,
  holds = [],
  className,
  style,
  children,
}: {
  label: string;
  /** The components drawn on the card that are no part of their own. */
  holds?: readonly string[];
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) => (
  <Card
    variant="filled"
    {...{ [PART_ATTRIBUTE]: ['Card', ...holds].join(' + ') }}
    role="group"
    aria-label={label}
    tabIndex={0}
    className={`relative rounded-[28px] p-5 focus-visible:outline-2 focus-visible:outline-on-surface ${PART_OUTLINE_CLASSES} ${className}`}
    style={style}
  >
    {children}
  </Card>
);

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
import { fontOf, fontVariable, type ThemeFonts } from '@/lib/theme-fonts.ts';
import { PART_ATTRIBUTE, type ThemeKeys } from '@/lib/theme-keys.ts';
import { roleGroupsOf, roleVariable } from '@/lib/theme-roles.ts';
import { PART_OUTLINE_CLASSES, usePartCard } from './usePartCard.ts';

const KeyList = ({
  keys: { roles, fonts },
  themeFonts,
}: {
  keys: ThemeKeys;
  themeFonts: ThemeFonts;
}) => (
  <ul className="mt-1.5 grid grid-cols-[auto_auto] justify-start gap-x-3 gap-y-1 text-body-small text-on-surface">
    {roles.map((role) => (
      <li key={role} className="flex items-center gap-1.5">
        <span
          className="size-3.5 shrink-0 rounded-full border border-outline-variant"
          style={{ backgroundColor: `var(${roleVariable(role)})` }}
        />
        {role}
      </li>
    ))}
    {fonts.map((role) => {
      const { id, family } = fontOf(themeFonts[role]);
      return (
        <li key={role} className="flex items-center gap-1.5">
          {role}
          <span
            className="text-on-surface-variant"
            style={{ fontFamily: `var(${fontVariable(id)})` }}
          >
            {family}
          </span>
        </li>
      );
    })}
  </ul>
);

/**
 * Holds the parts of a preview, and the card that names what each one is made of: its component, and the keys of the theme it is
 * drawn with in its current state.
 */
export const PreviewParts = ({
  mode,
  theme: { fonts, ownPalettes },
  children,
}: {
  mode: 'light' | 'dark';
  theme: Pick<ThemeDraft, 'fonts' | 'ownPalettes'>;
  children: ReactNode;
}) => {
  const cardId = useId();
  const previewRef = useRef<HTMLDivElement>(null);
  /** The corner of the window: the card is carried from there to the mouse. */
  const cornerRef = useRef<HTMLSpanElement>(null);
  const roles = useMemo(
    () => roleGroupsOf(ownPalettes).flatMap((group) => group.roles),
    [ownPalettes],
  );
  const { read, isOpen, followsMouse, onOpenChange, previewHandlers } =
    usePartCard(cardId, roles);
  const part = read?.part ?? null;
  const partRef = useMemo(() => ({ current: part }), [part]);

  return (
    <div ref={previewRef} {...previewHandlers}>
      {children}
      {createPortal(
        <span ref={cornerRef} className="fixed top-0 left-0" />,
        document.body,
      )}
      <Tooltip
        id={cardId}
        variant="rich"
        targetRef={previewRef}
        anchorRef={followsMouse ? cornerRef : partRef}
        position={followsMouse ? 'bottom-right' : 'auto'}
        // The focus is followed by the preview, for the keyboard alone, and it is the focused control that the card describes.
        trigger="hover"
        describeTarget={false}
        openDelay={150}
        closeDelay={100}
        open={isOpen}
        onOpenChange={onOpenChange}
        // In the colours of the preview, told apart from the parts it passes over, and never in the way of the mouse.
        className={() => ({
          toolTip: `${mode} pointer-events-none m-0 max-w-[calc(100vw-1rem)] bg-surface-container-highest`,
          container: 'px-3 py-2',
        })}
        content={
          read && (
            <>
              <p className="text-label-large text-on-surface">
                {read.part.getAttribute(PART_ATTRIBUTE)}
              </p>
              <KeyList keys={read.keys} themeFonts={fonts} />
            </>
          )
        }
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

import {
  createContext,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { TOOLTIP_LONG_PRESS_DELAY } from '@udixio/core';
import { Card, Tooltip } from '@udixio/ui-react';
import type { ThemeDraft } from '@/lib/theme-draft.ts';
import { fontOf, fontVariable } from '@/lib/theme-fonts.ts';
import { PART_ATTRIBUTE, type ThemeKeys } from '@/lib/theme-keys.ts';
import { roleGroupsOf, roleVariable } from '@/lib/theme-roles.ts';
import { useThemeKeys } from './useThemeKeys.ts';

type PreviewTheme = Pick<ThemeDraft, 'fonts' | 'ownPalettes'>;

interface PreviewContextValue {
  /** The theme the parts are drawn with. */
  theme: PreviewTheme;
  /** Whether the visitor moves with the keyboard: a field focused by a tap is one they are trying, not asking about. */
  usesKeyboard: RefObject<boolean>;
}
const PreviewContext = createContext<PreviewContextValue | null>(null);

const usePreview = () => {
  const preview = useContext(PreviewContext);
  if (!preview) throw new Error('A preview part needs a PreviewParts');
  return preview;
};

/** Holds the parts of a preview, and the theme they are drawn with. */
export const PreviewParts = ({
  theme,
  children,
}: {
  theme: PreviewTheme;
  children: ReactNode;
}) => {
  const usesKeyboard = useRef(false);

  useEffect(() => {
    const onKeyDown = () => {
      usesKeyboard.current = true;
    };
    const onPointerDown = () => {
      usesKeyboard.current = false;
    };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);

  const value = useMemo(() => ({ theme, usesKeyboard }), [theme]);
  return (
    <PreviewContext.Provider value={value}>{children}</PreviewContext.Provider>
  );
};

const KeyList = ({ keys: { roles, fonts } }: { keys: ThemeKeys }) => {
  const { theme } = usePreview();
  return (
    <ul className="mt-2 grid gap-1.5 text-body-medium text-on-surface">
      {roles.map((role) => (
        <li key={role} className="flex items-center gap-2.5">
          <span
            className="size-5 shrink-0 rounded-full border border-outline-variant"
            style={{ backgroundColor: `var(${roleVariable(role)})` }}
          />
          {role}
        </li>
      ))}
      {fonts.map((role) => {
        const { id, family } = fontOf(theme.fonts[role]);
        const fontFamily = `var(${fontVariable(id)})`;
        return (
          <li key={role} className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="w-5 shrink-0 text-center"
              style={{ fontFamily }}
            >
              Aa
            </span>
            {role}
            <span className="text-on-surface-variant" style={{ fontFamily }}>
              {family}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

/** Names what a part is made of: its components, and the keys of the theme they are drawn with in their current state. */
const PartTooltip = ({
  components,
  targetRef,
  partRef = targetRef,
}: {
  components: readonly string[];
  targetRef: RefObject<HTMLElement | null>;
  /** What the tooltip describes, when it is more than its target. */
  partRef?: RefObject<HTMLElement | null>;
}) => {
  const {
    theme: { ownPalettes },
    usesKeyboard,
  } = usePreview();
  const roles = useMemo(
    () => roleGroupsOf(ownPalettes).flatMap((group) => group.roles),
    [ownPalettes],
  );
  const { keys, open, setOpen } = useThemeKeys(partRef, roles);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return undefined;
    const onFocusIn = () => {
      if (usesKeyboard.current) setOpen(true);
    };
    const onFocusOut = () => setOpen(false);
    target.addEventListener('focusin', onFocusIn);
    target.addEventListener('focusout', onFocusOut);
    return () => {
      target.removeEventListener('focusin', onFocusIn);
      target.removeEventListener('focusout', onFocusOut);
    };
  }, [targetRef, usesKeyboard, setOpen]);

  return (
    <Tooltip
      variant="rich"
      position="auto"
      targetRef={targetRef}
      // The focus is followed above, for the keyboard alone.
      trigger="hover"
      open={open}
      onOpenChange={setOpen}
      // Told apart from the cards it opens over.
      className="bg-surface-container-highest"
      content={
        <>
          <p className="text-title-small text-on-surface">
            {components.join(' + ')}
          </p>
          <KeyList keys={keys} />
        </>
      }
    />
  );
};

/** A live component of the preview: pointing at it, reaching it with the keyboard or holding it says what it is made of. */
export const PreviewPart = ({
  component,
  className = 'w-fit',
  children,
}: {
  component: string;
  className?: string;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { usesKeyboard } = usePreview();
  const touchedAt = useRef<number | null>(null);

  const onPointerDown = ({ pointerType, timeStamp }: PointerEvent) => {
    touchedAt.current = pointerType === 'touch' ? timeStamp : null;
  };
  /** Holding a part asks what it is: the release must not use it too. */
  const onClick = (event: MouseEvent) => {
    const start = touchedAt.current;
    touchedAt.current = null;
    if (
      start === null ||
      usesKeyboard.current ||
      event.timeStamp - start < TOOLTIP_LONG_PRESS_DELAY
    )
      return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <>
      <div
        ref={ref}
        {...{ [PART_ATTRIBUTE]: '' }}
        onPointerDownCapture={onPointerDown}
        onClickCapture={onClick}
        className={`pointer-events-auto relative max-w-full ${className}`}
      >
        {children}
      </div>
      <PartTooltip components={[component]} targetRef={ref} />
    </>
  );
};

/** A card of the preview. What it holds is told apart from it: its own tooltip belongs to the ground behind its parts, so that only one of them answers at a time. */
export const PreviewCard = ({
  label,
  holds = [],
  className,
  style,
  children,
}: {
  label: string;
  /** The components drawn on the card that have no part of their own. */
  holds?: readonly string[];
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const groundRef = useRef<HTMLDivElement>(null);
  return (
    <Card
      ref={cardRef}
      variant="filled"
      className={`pointer-events-none relative rounded-[28px] p-5 ${className}`}
      style={style}
    >
      <div
        ref={groundRef}
        role="group"
        aria-label={label}
        tabIndex={0}
        className="pointer-events-auto absolute inset-0 rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current"
      />
      {children}
      <PartTooltip
        components={['Card', ...holds]}
        targetRef={groundRef}
        partRef={cardRef}
      />
    </Card>
  );
};

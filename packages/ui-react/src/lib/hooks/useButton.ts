import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ComponentProps,
  MouseEventHandler,
  ReactNode,
  Ref,
  SyntheticEvent,
} from 'react';
import { useMemo } from 'react';
import {
  type ButtonIconPosition,
  type ButtonInterface,
  type ButtonProps,
  buttonStyle,
  type ComponentClassName,
  type Icon,
  type StateLayerShapeMotion,
  getButtonPressTransition,
  getButtonProgressColor,
  getButtonShapeMotion,
  getButtonStateColor,
  resolveButtonIconPosition,
} from '@udixio/core';
import { createUseStyle } from '../utils/create-use-style';
import { useControllableState } from '../utils/use-controllable-state';

/** React content accepted as the button's sole visible-content source. */
export type ReactButtonChildren = Exclude<
  ReactNode,
  boolean | null | undefined
>;

type ReactButtonContentConstraint =
  | {
      label: string;
      children?: never;
    }
  | {
      label?: never;
      children: ReactButtonChildren;
    };

type ReactButtonOwnProps = Omit<ButtonProps, 'label'> & {
  /** Visible text content. Do not combine with `children`. */
  label?: string;
  /** Custom visible content. Use `aria-label` when it has no accessible text. */
  children?: ReactButtonChildren;
  /** Classes or state-aware element classes applied through the shared style contract. */
  className?: ComponentClassName<ButtonInterface>['className'];
  /** Notifies an accepted toggle-state request. */
  onPressedChange?: (pressed: boolean) => void;
};

type ReactButtonActionProps = ReactButtonOwnProps &
  ReactButtonContentConstraint &
  Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    keyof ReactButtonOwnProps | 'children' | 'className' | 'onClick'
  > & {
    href?: undefined;
    /** Ref forwarded to the native button element. */
    ref?: Ref<HTMLButtonElement>;
    /** Handles clicks accepted by the button interaction contract. */
    onClick?: MouseEventHandler<HTMLButtonElement>;
  };

type ReactButtonLinkProps = ReactButtonOwnProps &
  ReactButtonContentConstraint &
  Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    keyof ReactButtonOwnProps | 'children' | 'className' | 'onClick' | 'href'
  > & {
    /** Navigation destination; switches the native element from button to link. */
    href: string;
    /** Ref forwarded to the native anchor element. */
    ref?: Ref<HTMLAnchorElement>;
    /** Handles clicks accepted by the link interaction contract. */
    onClick?: MouseEventHandler<HTMLAnchorElement>;
  };

export type ReactButtonProps = ReactButtonActionProps | ReactButtonLinkProps;

type NativeActionProps = Omit<
  ComponentProps<'button'>,
  keyof ReactButtonOwnProps | 'children' | 'className' | 'onClick'
>;
type NativeLinkProps = Omit<
  ComponentProps<'a'>,
  keyof ReactButtonOwnProps | 'children' | 'className' | 'onClick' | 'href'
>;

function getNativeElementProps(
  props: ReactButtonActionProps,
): NativeActionProps;
function getNativeElementProps(props: ReactButtonLinkProps): NativeLinkProps;
function getNativeElementProps(props: ReactButtonProps) {
  const {
    children: _children,
    className: _className,
    defaultPressed: _defaultPressed,
    disabled: _disabled,
    edgeAligned: _edgeAligned,
    href: _href,
    icon: _icon,
    iconPosition: _iconPosition,
    label: _label,
    loading: _loading,
    onClick: _onClick,
    onPressedChange: _onPressedChange,
    pressed: _pressed,
    ref: _ref,
    shape: _shape,
    shapeFeedback: _shapeFeedback,
    size: _size,
    stateColor: _stateColor,
    toggleable: _toggleable,
    motion: _motion,
    type: _type,
    variant: _variant,
    ...nativeProps
  } = props;

  void {
    _children,
    _className,
    _defaultPressed,
    _disabled,
    _edgeAligned,
    _href,
    _icon,
    _iconPosition,
    _label,
    _loading,
    _onClick,
    _onPressedChange,
    _pressed,
    _ref,
    _shape,
    _shapeFeedback,
    _size,
    _stateColor,
    _toggleable,
    _motion,
    _type,
    _variant,
  };

  return nativeProps;
}

export const useButtonStyle = createUseStyle(buttonStyle);

/** The native element a button renders, with every attribute and handler it carries. */
export type UseButtonRoot =
  | { element: 'a'; props: ComponentProps<'a'> }
  | { element: 'button'; props: ComponentProps<'button'> };

export interface UseButtonReturn {
  /** `false` when neither `label` nor children give visible content: the button then renders nothing. */
  hasVisibleLabel: boolean;
  /** The visible content: the children when given, otherwise `label`. */
  content: ReactNode;
  /** The icon to render, if any. */
  icon: Icon | undefined;
  /** The side of the content the icon sits on, resolved for the reading direction. */
  iconPosition: ButtonIconPosition;
  /** Whether the loading indicator is shown. */
  loading: boolean;
  /** The classes of each element of the button's anatomy (`button`, `touchTarget`, `stateLayer`, `label`, `icon`). */
  styles: Record<ButtonInterface['elements'][number], string>;
  /** What the state layer needs: the theme colour of its states and the shape motion it shares with the button. */
  stateLayer: {
    colorName: string;
    shapeMotion: StateLayerShapeMotion;
  };
  /** The theme colour of the loading indicator, as a CSS value. */
  progressColor: string;
  /** The native root element and its props: spread them on `<a>` or `<button>`. */
  root: UseButtonRoot;
}

/**
 * The behaviour of a Button without its markup: state, styles and the props of its native root.
 *
 * `Button` is this hook plus its markup. A copied Button (see `udixio add button`) keeps calling it, so its fixes still
 * arrive with the package while the markup is the app's own.
 */
export function useButton(props: ReactButtonProps): UseButtonReturn {
  const {
    variant = 'filled',
    disabled = false,
    type = 'button',
    icon,
    href,
    label,
    edgeAligned = false,
    className,
    iconPosition = 'start',
    loading = false,
    shape = 'rounded',
    toggleable = false,
    pressed,
    defaultPressed = false,
    onPressedChange,
    size = 'medium',
    shapeFeedback = 'morph',
    stateColor,
    motion,
    children,
  } = props;
  const hasCustomContent =
    children !== undefined &&
    children !== null &&
    typeof children !== 'boolean' &&
    children !== '';
  const content = hasCustomContent ? children : label;
  const hasVisibleLabel =
    content !== undefined && content !== null && content !== '';
  const isToggleButton = toggleable && href === undefined;
  const [pressedState, setPressedState] = useControllableState({
    value: pressed,
    defaultValue: defaultPressed,
    onChange: onPressedChange,
    componentName: 'Button',
    stateName: 'pressed',
  });
  const isPressed = isToggleButton && pressedState;

  const shapeMotion = useMemo(
    () =>
      getButtonShapeMotion({
        size,
        shape,
        shapeFeedback,
        isPressed,
        disabled: disabled || loading,
        motion,
      }),
    [disabled, isPressed, loading, shape, shapeFeedback, size, motion],
  );

  const styles = useButtonStyle({
    type,
    icon,
    iconPosition,
    shapeFeedback,
    stateColor,
    motion,
    size,
    edgeAligned,
    shape,
    disabled,
    loading,
    variant,
    className,
    isPressed,
    toggleable: isToggleButton,
    pressed,
    defaultPressed,
    label,
  }) as UseButtonReturn['styles'];

  if (
    !hasVisibleLabel &&
    typeof process !== 'undefined' &&
    process.env?.NODE_ENV !== 'production'
  ) {
    console.error(
      'Udixio UI: <Button> requires one non-empty `label` or `children` content source. Rendering nothing.',
    );
  }

  const handlePress = (event: SyntheticEvent): boolean => {
    const interaction = getButtonPressTransition({
      disabled,
      loading,
      toggleable: isToggleButton,
      isPressed,
    });

    if (interaction.blocked) {
      event.preventDefault();
      event.stopPropagation();
      return false;
    }

    if (interaction.nextPressed !== undefined) {
      setPressedState(interaction.nextPressed);
    }

    return true;
  };

  const sharedElementProps = {
    className: styles.button,
    'aria-pressed': isToggleButton ? isPressed : undefined,
    'aria-busy': loading || undefined,
  };
  const interactionBlocked = disabled || loading;

  let root: UseButtonRoot;
  if (props.href !== undefined) {
    const nativeProps = getNativeElementProps(props);
    root = {
      element: 'a',
      props: {
        ref: props.ref,
        ...nativeProps,
        ...sharedElementProps,
        href: interactionBlocked ? undefined : href,
        'aria-disabled': interactionBlocked || undefined,
        tabIndex: interactionBlocked ? -1 : nativeProps.tabIndex,
        role: interactionBlocked ? 'link' : nativeProps.role,
        onClick: (event) => {
          if (handlePress(event)) {
            props.onClick?.(event);
          }
        },
      },
    };
  } else {
    const actionProps = props;
    const nativeProps = getNativeElementProps(actionProps);
    root = {
      element: 'button',
      props: {
        ref: actionProps.ref,
        ...nativeProps,
        ...sharedElementProps,
        type,
        disabled: interactionBlocked,
        onClick: (event) => {
          if (handlePress(event)) {
            actionProps.onClick?.(event);
          }
        },
      },
    };
  }

  return {
    hasVisibleLabel,
    content,
    icon,
    iconPosition: resolveButtonIconPosition(iconPosition),
    loading,
    styles,
    stateLayer: {
      colorName:
        stateColor ??
        getButtonStateColor({
          variant,
          toggleable: isToggleButton,
          isPressed,
        }),
      shapeMotion,
    },
    progressColor: getButtonProgressColor({
      variant,
      disabled,
      toggleable: isToggleButton,
      isPressed,
    }),
    root,
  };
}

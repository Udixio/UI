import type { CSSProperties } from 'react';
import { type ReactButtonProps, useButton } from '../hooks/useButton';
import { Icon } from '../icon';
import { ProgressIndicator } from './ProgressIndicator';
import { StateLayer } from './StateLayer';

/**
 * Buttons prompt most actions in a UI
 * @status stable
 * @category Action
 * @devx
 * - Requires exactly one visible-content source: `label` or children.
 * - Custom non-text children require an explicit accessible name such as `aria-label`.
 * - `pressed` is controlled; `defaultPressed` initializes uncontrolled usage.
 * - `toggleable` enables `aria-pressed` and `onPressedChange` on action buttons.
 * - `type` defaults to `'button'` to prevent accidental form submits.
 * - The markup can be copied into an app with `udixio add button`; the copy keeps its behaviour through `useButton`.
 * @a11y
 * - Uses native button/link semantics and preserves its accessible name while loading.
 * - Provides a 48px touch target and a visible `:focus-visible` outline.
 * @limitations
 * - When `href` is set with `disabled`, the link is made inert via `aria-disabled` and `tabIndex={-1}`.
 * - Navigation links ignore toggle state; use `aria-current` for the current destination.
 */
export const Button = (props: ReactButtonProps) => {
  const button = useButton(props);

  if (!button.hasVisibleLabel) {
    return null;
  }

  const { styles } = button;
  const iconElement = button.icon ? (
    <Icon icon={button.icon} className={styles.icon} />
  ) : null;

  const content = (
    <>
      <span className={styles.touchTarget}></span>
      <StateLayer
        shapeMotion={button.stateLayer.shapeMotion}
        className={styles.stateLayer}
        colorName={button.stateLayer.colorName}
        stateClassName={'state-ripple-group-[button]'}
      />

      {button.iconPosition === 'start' && iconElement}
      {button.loading && (
        <span
          aria-hidden="true"
          className={
            '!absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2'
          }
        >
          <ProgressIndicator
            className={() => ({
              progressIndicator: 'h-6 w-6',
              // `activeIndicator` always carries its own `stroke-primary`
              // class, which wins over an inherited `stroke` value from an
              // ancestor's inline style. Overriding it directly (with
              // `!important`) through a CSS variable is what actually lets
              // the color apply, matching the `--state-color` pattern used
              // by the shared state layer.
              activeIndicator: '!stroke-[var(--button-progress-color)]',
            })}
            aria-hidden="true"
            style={
              {
                '--button-progress-color': button.progressColor,
              } as CSSProperties
            }
            variant={'circular-indeterminate'}
          />
        </span>
      )}
      <span className={styles.label}>{button.content}</span>
      {button.iconPosition === 'end' && iconElement}
    </>
  );

  return button.root.element === 'a' ? (
    <a {...button.root.props}>{content}</a>
  ) : (
    <button {...button.root.props}>{content}</button>
  );
};

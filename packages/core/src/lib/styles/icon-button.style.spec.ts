import { describe, expect, it } from 'vitest';
import { iconButtonStyle } from './icon-button.style';

type IconButtonState = Parameters<typeof iconButtonStyle>[0];

describe('icon button touch target', () => {
  it('stays at least 48 x 48 around the smallest, narrowest button', () => {
    const styles = iconButtonStyle({
      variant: 'standard',
      size: 'xSmall',
      width: 'narrow',
      disabled: false,
      isPressed: false,
      toggleable: false,
    } as unknown as IconButtonState);

    expect(styles.iconButton).toContain('p-1.5');
    expect(styles.touchTarget).toContain('h-12');
    expect(styles.touchTarget).toContain('min-w-12');
    expect(styles.touchTarget).toContain('-translate-x-1/2');
  });
});

import '@udixio/motion/presets';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { getBinding } from '@udixio/motion';
import { Button } from '../button/button';
import { Motion } from './motion';

@Component({
  standalone: true,
  imports: [Button, Motion],
  template: `<udx-button udxPress="press" label="Save" [href]="href" />`,
})
class ButtonHost {
  href: string | undefined = undefined;
}

describe('a press on a Udixio component, with no wrapper (trial)', () => {
  /** Waits until the condition holds: a press is bound once its motion is defined, not at the first render. */
  const waitFor = async (condition: () => boolean, timeout = 3000) => {
    const started = Date.now();
    while (!condition()) {
      if (Date.now() - started > timeout) throw new Error('condition not met');
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  };

  // The press is bound on the host: when the button is swapped for a link, the same binding moves to the link, which is the box now.
  it('follows the root when udx-button renders a link in place of its button', async () => {
    const fixture = TestBed.createComponent(ButtonHost);
    fixture.detectChanges();
    TestBed.flushEffects();
    const host = fixture.nativeElement.querySelector(
      'udx-button',
    ) as HTMLElement;
    await waitFor(() => getBinding(host, 'press') !== undefined);
    const before = getBinding(host, 'press');
    expect(before).toBeDefined();
    fixture.componentInstance.href = '/docs';
    fixture.detectChanges();
    TestBed.flushEffects();
    await Promise.resolve();
    const link = host.querySelector('a') as HTMLAnchorElement;
    expect(link).not.toBeNull();
    expect(getBinding(host, 'press')).toBe(before);
    fixture.destroy();
  });
});

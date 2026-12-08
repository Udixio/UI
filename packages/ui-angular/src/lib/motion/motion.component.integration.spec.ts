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
  // Carried by Task 24b: a link that replaces the button of udx-button takes the press (the attachment follows its box swap).
  it.skip('follows the root when udx-button renders a link in place of its button', async () => {
    const fixture = TestBed.createComponent(ButtonHost);
    fixture.detectChanges();
    TestBed.flushEffects();
    const host = fixture.nativeElement.querySelector(
      'udx-button',
    ) as HTMLElement;
    const before = getBinding(host.querySelector('button')!, 'press');
    fixture.componentInstance.href = '/docs';
    fixture.detectChanges();
    TestBed.flushEffects();
    await Promise.resolve();
    const link = host.querySelector('a') as HTMLAnchorElement;
    expect(link).not.toBeNull();
    expect(getBinding(link, 'press')).toBeDefined();
    expect(getBinding(link, 'press')).not.toBe(before);
    fixture.destroy();
  });
});

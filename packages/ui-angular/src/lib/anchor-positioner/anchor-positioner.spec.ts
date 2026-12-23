import { Component, ElementRef, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AnchorPositioner } from './anchor-positioner';

// jsdom lacks ResizeObserver; the fallback controller needs it to mount
// when the environment reports no CSS Anchor Positioning support.
class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
(globalThis as any).ResizeObserver ??= NoopResizeObserver;

// The content mounts on the render after the first one (`afterNextRender`):
// the browser schedules that render itself, so a test pumps it here.
const renderMounted = (fixture: { detectChanges(): void }): void => {
  fixture.detectChanges();
  fixture.detectChanges();
};

@Component({
  standalone: true,
  imports: [AnchorPositioner],
  template: `
    <button #anchorEl>Anchor</button>
    <udx-anchor-positioner [anchor]="anchorRef()" [position]="position">
      <div class="content">Floating</div>
    </udx-anchor-positioner>
  `,
})
class Harness {
  readonly anchorRef = viewChild.required<ElementRef<HTMLButtonElement>>(
    'anchorEl',
  );
  position: 'top' | 'bottom' | 'left' | 'right' = 'bottom';
}

describe('AnchorPositioner (Angular)', () => {
  let fixture: ComponentFixture<Harness>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Harness],
    }).compileComponents();
    fixture = TestBed.createComponent(Harness);
  });

  afterEach(() => {
    document.querySelectorAll('.content').forEach((el) => el.parentElement?.remove());
  });

  it('renders nothing in place before the browser mounts it', () => {
    // The first render runs before any tick has portaled the content: the
    // state the server markup is in. The content must not sit in the host.
    fixture.componentRef.changeDetectorRef.detectChanges();

    expect(fixture.nativeElement.querySelector('.content')).toBeNull();
    expect(document.querySelector('.content')).toBeNull();
  });

  it('portals its content to document.body', () => {
    renderMounted(fixture);

    const floating = document.querySelector('.content');
    expect(floating).not.toBeNull();
    expect(fixture.nativeElement.contains(floating)).toBe(false);
    expect(document.body.contains(floating)).toBe(true);
  });

  it('removes the portaled node on destroy', () => {
    renderMounted(fixture);
    expect(document.querySelector('.content')).not.toBeNull();

    fixture.destroy();
    expect(document.querySelector('.content')).toBeNull();
  });
});

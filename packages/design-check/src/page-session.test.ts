// The page session's viewport of each width, the section values of the command line, and the emulation of a phone's
// pointer, in a real browser (no project, no server).
import assert from 'node:assert/strict';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { Browser, Page } from 'playwright-core';
import {
  NETWORK_IDLE_MS,
  NETWORK_QUIET_MS,
  openPage,
  parseSectionSpec,
  trackNetwork,
  usualHeightOf,
  viewportFor,
} from './page-session';
import { launchBrowser } from './test-support/browser';

let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});

afterAll(async () => {
  await browser.close();
});

// Opens a blank page at width the way the commands open one (openPage) and calls callback(page); its context is closed
// after.
async function withPage<T>(
  width: number,
  callback: (page: Page) => Promise<T>,
): Promise<T> {
  const { context, page } = await openPage(browser, { width });
  try {
    await page.goto('about:blank');
    return await callback(page);
  } finally {
    await context.close();
  }
}

const pointerOf = (page: Page) =>
  page.evaluate(() => ({
    coarse: matchMedia('(pointer: coarse)').matches,
    fine: matchMedia('(pointer: fine)').matches,
  }));

it('the viewport of a width is its usual height when the table has one, the phone or desktop height otherwise', () => {
  assert.deepEqual(viewportFor(1024), { width: 1024, height: 768 });
  assert.deepEqual(viewportFor(1280), { width: 1280, height: 800 });
  assert.deepEqual(viewportFor(1440), { width: 1440, height: 900 });
  assert.deepEqual(viewportFor(390), { width: 390, height: 844 });
  assert.equal(usualHeightOf(1023), null);
  assert.deepEqual(viewportFor(1100), { width: 1100, height: 900 });
  assert.deepEqual(viewportFor(500), { width: 500, height: 844 });
});

it('a --section value is a number for a 1-based index and a CSS selector otherwise', () => {
  assert.equal(parseSectionSpec('3'), 3);
  assert.equal(parseSectionSpec('main > .hero'), 'main > .hero');
  assert.equal(parseSectionSpec('2nd'), '2nd');
});

it('a phone width gets a coarse pointer, a desktop width keeps its fine one', async () => {
  const phone = await withPage(390, pointerOf);
  assert.deepEqual(phone, { coarse: true, fine: false });
  const desktop = await withPage(1440, pointerOf);
  assert.deepEqual(desktop, { coarse: false, fine: true });
});

describe('trackNetwork', () => {
  // A stand-in for the Playwright page: it keeps the listeners and emits the request events the tracker reads.
  function eventsPage() {
    const listeners = new Map<string, Set<() => void>>();
    const stub = {
      on(event: string, listener: () => void) {
        listeners.set(event, (listeners.get(event) ?? new Set()).add(listener));
      },
      off(event: string, listener: () => void) {
        listeners.get(event)?.delete(listener);
      },
      emit(event: string) {
        for (const listener of listeners.get(event) ?? []) listener();
      },
      listening: () =>
        [...listeners.values()].reduce((n, set) => n + set.size, 0),
    };
    return stub as unknown as Page & {
      emit(event: string): void;
      listening(): number;
    };
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('settles quiet once no request has been in flight for NETWORK_QUIET_MS', async () => {
    vi.useFakeTimers();
    const page = eventsPage();
    const tracker = trackNetwork(page);
    page.emit('request');
    page.emit('requestfinished');
    const settled = tracker.settle();
    await vi.advanceTimersByTimeAsync(NETWORK_QUIET_MS - 1);
    let done = false;
    void settled.then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await settled).toBe(true);
    tracker.stop();
  });

  it('a request that starts again within the quiet period starts it over', async () => {
    vi.useFakeTimers();
    const page = eventsPage();
    const tracker = trackNetwork(page);
    page.emit('request');
    page.emit('requestfinished');
    const settled = tracker.settle();
    await vi.advanceTimersByTimeAsync(NETWORK_QUIET_MS / 2);
    page.emit('request');
    page.emit('requestfinished');
    await vi.advanceTimersByTimeAsync(NETWORK_QUIET_MS - 1);
    let done = false;
    void settled.then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await settled).toBe(true);
    tracker.stop();
  });

  it('a request that never finishes keeps the page busy: settle gives up after NETWORK_IDLE_MS and resolves false', async () => {
    vi.useFakeTimers();
    const page = eventsPage();
    const tracker = trackNetwork(page);
    page.emit('request');
    const settled = tracker.settle();
    await vi.advanceTimersByTimeAsync(NETWORK_IDLE_MS);
    expect(await settled).toBe(false);
    tracker.stop();
  });

  it('stop takes the listeners off the page', () => {
    const page = eventsPage();
    const tracker = trackNetwork(page);
    expect(page.listening()).toBe(3);
    tracker.stop();
    expect(page.listening()).toBe(0);
  });
});

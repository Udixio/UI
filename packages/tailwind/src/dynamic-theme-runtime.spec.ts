import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDynamicThemeWorker } from './create-dynamic-theme-worker.browser';
import { TailwindPlugin } from './browser/tailwind.plugin';
import {
  DynamicThemeRuntime,
  type DynamicThemeRuntimeOptions,
  type DynamicThemeWorker,
} from './dynamic-theme-runtime';
import { createDynamicThemeWorkerMessage } from './dynamic-theme-worker.processor';
import {
  createUdixioProviderConfig,
  expectedThemeCssColors,
  readThemeCssColors,
  ThemeProviderWorkerMock,
  UDIXIO_THEME_PROVIDER_REFERENCE,
} from './test-support/theme-provider-test-utils';

const { purpleLight, purpleDark, redDark } =
  UDIXIO_THEME_PROVIDER_REFERENCE.cases;

const PURPLE = expectedThemeCssColors('purple');
const RED = expectedThemeCssColors('red');

let runtime: DynamicThemeRuntime;
let css: string[];

function start(createWorker: DynamicThemeRuntimeOptions['createWorker']) {
  css = [];
  runtime = new DynamicThemeRuntime({
    config: createUdixioProviderConfig(purpleLight),
    throttleDelay: 0,
    createWorker,
    createWorkerMessage: createDynamicThemeWorkerMessage,
    getCss: (api) =>
      api.plugins.getPlugin(TailwindPlugin).getInstance().outputCss,
    onCss: (value) => css.push(value),
  });
  runtime.start();
}

const colors = () => readThemeCssColors(css.at(-1) ?? '');
const change = (state: Parameters<typeof createUdixioProviderConfig>[0]) =>
  runtime.update(createUdixioProviderConfig(state));

beforeEach(() => ThemeProviderWorkerMock.reset());

afterEach(() => {
  runtime.destroy();
  vi.unstubAllGlobals();
});

describe('DynamicThemeRuntime', () => {
  it('asks for the worker at the first change, not before', async () => {
    const createWorker = vi.fn(() => new ThemeProviderWorkerMock());
    start(createWorker);
    await vi.waitFor(() => expect(colors()).toEqual(PURPLE));
    expect(createWorker).not.toHaveBeenCalled();

    change(redDark);
    await vi.waitFor(() => expect(colors()).toEqual(RED));
    change(purpleDark);
    await vi.waitFor(() => expect(colors()).toEqual(PURPLE));
    expect(createWorker).toHaveBeenCalledTimes(1);
  });

  it('applies the changes made while the worker downloads, then hands over to it', async () => {
    let arrive: (worker: DynamicThemeWorker) => void = () => undefined;
    start(() => new Promise((resolve) => (arrive = resolve)));
    await vi.waitFor(() => expect(colors()).toEqual(PURPLE));

    change(redDark);
    await vi.waitFor(() => expect(colors()).toEqual(RED));

    const worker = new ThemeProviderWorkerMock();
    arrive(worker);
    await Promise.resolve();
    change(purpleDark);
    await vi.waitFor(() => expect(colors()).toEqual(PURPLE));
    expect(worker.messages).toHaveLength(1);
  });

  it('keeps working when the worker cannot be downloaded', async () => {
    const createWorker = vi.fn(() => Promise.reject(new Error('offline')));
    start(createWorker);
    await vi.waitFor(() => expect(colors()).toEqual(PURPLE));

    change(redDark);
    await vi.waitFor(() => expect(colors()).toEqual(RED));
    change(purpleDark);
    await vi.waitFor(() => expect(colors()).toEqual(PURPLE));
    expect(createWorker).toHaveBeenCalledTimes(1);
  });

  it('stops a worker that arrives after its own end', async () => {
    let arrive: (worker: DynamicThemeWorker) => void = () => undefined;
    start(() => new Promise((resolve) => (arrive = resolve)));
    await vi.waitFor(() => expect(colors()).toEqual(PURPLE));
    change(redDark);
    await vi.waitFor(() => expect(colors()).toEqual(RED));

    runtime.destroy();
    const worker = new ThemeProviderWorkerMock();
    arrive(worker);
    await vi.waitFor(() => expect(worker.terminated).toBe(true));
  });
});

describe('createDynamicThemeWorker', () => {
  it('still answers a message sent at once, when the worker is there', async () => {
    vi.stubGlobal('Worker', ThemeProviderWorkerMock);
    start(createDynamicThemeWorker);
    await vi.waitFor(() => expect(colors()).toEqual(PURPLE));

    change(redDark);
    await vi.waitFor(() => expect(colors()).toEqual(RED));
    change(purpleDark);
    await vi.waitFor(() => expect(colors()).toEqual(PURPLE));
    await vi.waitFor(() =>
      expect(ThemeProviderWorkerMock.instances[0]?.messages).toHaveLength(1),
    );
  });
});

import { chmod, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  BROWSER_ENV,
  BrowserNotFoundError,
  INSTALL_COMMAND,
  findBrowser,
  installBrowserArguments,
  launchBrowser,
  systemBrowserCandidates,
} from './browser';
import { makeProject, type TestProject } from './test-support/project';

let project: TestProject | null = null;
afterEach(async () => {
  await project?.remove();
  project = null;
});

// A search that finds no system browser on any machine: Windows with none of its program folders.
const NOTHING = { platform: 'win32', env: {} } as const;

async function executable(project: TestProject, name: string): Promise<string> {
  const path = join(project.dir, name);
  await writeFile(path, '#!/bin/sh\n');
  await chmod(path, 0o755);
  return path;
}

describe('systemBrowserCandidates', () => {
  it('lists the Chrome, Chromium and Edge executables of each directory of PATH on Linux, then the fixed places', () => {
    const candidates = systemBrowserCandidates({
      platform: 'linux',
      env: { PATH: '/usr/local/bin:/usr/bin' },
    });
    expect(candidates.slice(0, 2)).toEqual([
      '/usr/local/bin/google-chrome-stable',
      '/usr/local/bin/google-chrome',
    ]);
    expect(candidates).toContain('/usr/bin/chromium');
    expect(candidates).toContain('/usr/bin/microsoft-edge');
    expect(candidates).toContain('/opt/google/chrome/chrome');
  });

  it('lists the applications of macOS, the system ones and the user ones', () => {
    const candidates = systemBrowserCandidates({
      platform: 'darwin',
      env: { HOME: '/Users/me' },
    });
    expect(candidates[0]).toBe(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    );
    expect(candidates).toContain(
      '/Users/me/Applications/Chromium.app/Contents/MacOS/Chromium',
    );
  });

  it('lists the program folders of Windows that its environment names', () => {
    const candidates = systemBrowserCandidates({
      platform: 'win32',
      env: {
        PROGRAMFILES: 'C:\\Program Files',
        LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local',
      },
    });
    expect(candidates).toContain(
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    );
    expect(candidates).toContain(
      'C:\\Users\\me\\AppData\\Local\\Microsoft\\Edge\\Application\\msedge.exe',
    );
    expect(candidates.every((path) => !path.startsWith('undefined'))).toBe(
      true,
    );
  });
});

describe('findBrowser', () => {
  it('takes the executable the variable names', async () => {
    project = await makeProject();
    const path = await executable(project, 'my-browser');
    expect(
      await findBrowser({ ...NOTHING, env: { [BROWSER_ENV]: path } }),
    ).toEqual({
      source: 'env',
      executablePath: path,
    });
  });

  it('refuses a directory as the browser: it has the execute bit too, and is not a program', async () => {
    project = await makeProject();
    await expect(
      findBrowser({ ...NOTHING, env: { [BROWSER_ENV]: project.dir } }),
    ).rejects.toThrow(/not an executable file/);
  });

  it('skips a directory named like a browser on the PATH', async () => {
    project = await makeProject();
    const directory = join(project.dir, 'chromium');
    await mkdir(directory);
    const found = await findBrowser({
      platform: 'linux',
      env: { PATH: project.dir },
      playwrightPath: () => '/no/such/chromium',
    });
    expect(found?.executablePath).not.toBe(directory);
  });

  it('refuses a variable that names something that cannot be run, rather than looking elsewhere', async () => {
    await expect(
      findBrowser({ ...NOTHING, env: { [BROWSER_ENV]: '/no/such/browser' } }),
    ).rejects.toThrow(/UDIXIO_DESIGN_BROWSER names \/no\/such\/browser/);
  });

  it('takes the first browser of the system, before the Chromium of Playwright', async () => {
    project = await makeProject();
    const path = await executable(project, 'chromium');
    expect(
      await findBrowser({
        platform: 'linux',
        env: { PATH: project.dir },
        playwrightPath: () => path,
      }),
    ).toEqual({ source: 'system', executablePath: path });
  });

  it('falls back to the Chromium that Playwright installed, which Playwright launches by itself', async () => {
    project = await makeProject();
    const path = await executable(project, 'playwright-chromium');
    expect(
      await findBrowser({ ...NOTHING, playwrightPath: () => path }),
    ).toEqual({
      source: 'playwright',
      executablePath: null,
    });
  });

  it('is null when there is none, and downloads nothing', async () => {
    expect(
      await findBrowser({
        ...NOTHING,
        playwrightPath: () => '/no/such/chromium',
      }),
    ).toBeNull();
  });
});

describe('launchBrowser', () => {
  it('names the install command and the variable when there is no browser', async () => {
    const search = { ...NOTHING, playwrightPath: () => '/no/such/chromium' };
    await expect(launchBrowser(search)).rejects.toBeInstanceOf(
      BrowserNotFoundError,
    );
    await expect(launchBrowser(search)).rejects.toThrow(INSTALL_COMMAND);
    await expect(launchBrowser(search)).rejects.toThrow(BROWSER_ENV);
  });
});

describe('installBrowserArguments', () => {
  it("runs Playwright's CLI to install Chromium", () => {
    const [cli, ...rest] = installBrowserArguments();
    expect(cli).toMatch(/playwright-core.*cli\.js$/);
    expect(rest).toEqual(['install', 'chromium']);
  });
});

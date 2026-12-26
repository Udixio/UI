import { Button } from '@udixio/ui-react';
import { iArrowForward } from '@udixio/icons-rounded-400/arrow_forward';
import {
  CopyIconButton,
  useCopyToClipboard,
} from '@/components/CopyCodeButton';
import type { EngineSettings } from './engine';
import type { Framework } from './scenes';

export function Code({ children }: { children: string }) {
  return (
    <pre
      data-live
      className="mt-7 overflow-x-auto rounded-[1.75rem] bg-(--card) px-6 py-5 font-mono text-body-medium leading-relaxed text-on-surface lg:text-body-large"
    >
      <code>{children}</code>
    </pre>
  );
}

/** The configuration that gives what the reader has set. */
export function ThemeFile({
  settings: { own, contrast },
  source,
}: {
  settings: EngineSettings;
  source: string;
}) {
  const palettes = Object.entries(own).map(
    ([name, hue]) =>
      `    ${name}: (_, base) => ({ ...base, hue: ${Math.round(hue)} }),`,
  );
  return (
    <Code>
      {[
        '// theme.config.ts',
        'export default defineConfig({',
        `  sourceColor: '${source}',`,
        ...(contrast ? [`  contrastLevel: ${contrast},`] : []),
        '  palettes: {',
        ...palettes,
        "    brand: '#FF5722',",
        '  },',
        '});',
      ].join('\n')}
    </Code>
  );
}

const USE: Record<Framework, string> = {
  react: `import { Button }
  from '@udixio/ui-react';

<Button label="Save" onClick={save} />`,
  angular: `import { Button }
  from '@udixio/ui-angular';

<udx-button label="Save" (click)="save()" />`,
  svelte: `import { Button }
  from '@udixio/ui-svelte';

<Button label="Save" onclick={save} />`,
};
/** The packages that the guide of each framework installs. */
const PACKAGES: Record<Framework, readonly string[]> = {
  react: ['ui-react', 'core', 'theme', 'tailwind'],
  angular: ['ui-angular', 'core', 'motion', 'theme', 'tailwind'],
  svelte: ['ui-svelte', 'core', 'motion', 'theme', 'tailwind'],
};

export function FrameworkCode({ framework }: { framework: Framework }) {
  const { copied, copy, liveRef } = useCopyToClipboard();
  const install = `npm install ${PACKAGES[framework].map((name) => `@udixio/${name}`).join(' ')}`;
  return (
    <div data-live>
      <Code>{USE[framework]}</Code>
      <div className="mt-3 flex items-start gap-3 rounded-[1.75rem] bg-(--card) py-3 ps-6 pe-3 text-on-surface">
        <code className="min-w-0 flex-1 py-2.5 font-mono text-body-medium leading-relaxed lg:text-body-large">
          {install}
        </code>
        <CopyIconButton
          label="Copy the install command"
          copied={copied}
          onCopy={() => copy(install)}
        />
        <span ref={liveRef} className="sr-only" aria-live="polite" />
      </div>
      <div className="mt-6">
        <Button
          size="medium"
          label="Open the guide"
          href={`/get-started/${framework}`}
          icon={iArrowForward}
          iconPosition="end"
          className="bg-(--ink) text-(--ground)"
        />
      </div>
    </div>
  );
}

import { Button, Tab, Tabs } from '@udixio/ui-react';
import { iArrowForward } from '@udixio/icons-rounded-400/arrow_forward';
import {
  CopyIconButton,
  useCopyToClipboard,
} from '@/components/CopyCodeButton';
import {
  FRAMEWORK_LABELS,
  useChosenFramework,
} from '@/components/FrameworkTabs';
import {
  type ExampleFramework,
  setPreferredExampleFramework,
} from '@/stores/exampleFrameworkStore';

/** The frameworks that have components: the documentation's `html` choice is for motion only. */
export type ComponentFramework = Exclude<ExampleFramework, 'html'>;
const FRAMEWORKS = [
  'react',
  'angular',
  'svelte',
] as const satisfies readonly ComponentFramework[];

/**
 * The packages each guide installs. `@udixio/core` is among them because Tailwind reads the components' styles from
 * `node_modules/@udixio/core`, a folder that pnpm only makes for a package the app installs itself.
 */
const PACKAGES: Record<ComponentFramework, readonly string[]> = {
  react: ['ui-react', 'core', 'theme', 'tailwind'],
  angular: ['ui-angular', 'core', 'motion', 'theme', 'tailwind'],
  svelte: ['ui-svelte', 'core', 'motion', 'theme', 'tailwind'],
};

const command = (framework: ComponentFramework) =>
  `npm install ${PACKAGES[framework].map((name) => `@udixio/${name}`).join(' ')}`;

export type InstallProps = {
  /** The page that sets up each framework. */
  guides: Record<ComponentFramework, string>;
};

/** The way in: the visitor's framework, its install command and its guide. The choice is the documentation's, on every page. */
export function Install({ guides }: InstallProps) {
  const { framework: chosen } = useChosenFramework();
  const framework = chosen === 'html' ? 'react' : chosen;
  const { copied, copy, liveRef } = useCopyToClipboard();

  return (
    <div className="flex w-full flex-col gap-7 rounded-[2.5rem] bg-surface-container-lowest p-6 text-on-surface shadow-4 lg:p-9">
      <Tabs
        selectedTab={FRAMEWORKS.indexOf(framework)}
        onSelectedTabChange={(index) =>
          setPreferredExampleFramework(FRAMEWORKS[index ?? 0] ?? 'react')
        }
        className="bg-transparent"
      >
        {FRAMEWORKS.map((name) => (
          <Tab key={name} label={FRAMEWORK_LABELS[name]} />
        ))}
      </Tabs>
      <div className="flex items-start gap-3">
        <code className="min-w-0 flex-1 py-1.5 font-mono text-base leading-8 lg:text-lg">
          {command(framework)
            .split(' ')
            .map((word, index) => (
              <span key={word}>
                {index > 0 && ' '}
                <span className="whitespace-nowrap">{word}</span>
              </span>
            ))}
        </code>
        <CopyIconButton
          label="Copy the install command"
          copied={copied}
          onCopy={() => copy(command(framework))}
        />
        <span ref={liveRef} className="sr-only" aria-live="polite" />
      </div>
      <Button
        href={guides[framework]}
        size="medium"
        icon={iArrowForward}
        iconPosition="end"
        label={`Set up ${FRAMEWORK_LABELS[framework]}`}
      />
      <p className="mt-auto text-body-large text-on-surface-variant">
        Working with a coding agent? It can read the API you installed, with{' '}
        <a
          className="rounded-sm text-on-surface underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
          href="/agents"
        >
          the plugin or the MCP server
        </a>
        .
      </p>
    </div>
  );
}

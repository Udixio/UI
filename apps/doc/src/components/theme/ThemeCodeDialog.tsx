import type { ReactNode } from 'react';
import { iContentCopy } from '@udixio/icons-rounded-400/content_copy';
import { iCheck } from '@udixio/icons-rounded-400/check';
import { iDownload } from '@udixio/icons-rounded-400/download';
import { Button, Dialog } from '@udixio/ui-react';
import { themeConfigSource } from '@/lib/theme-export.ts';
import type { ThemeDraft } from '@/lib/theme-draft.ts';
import {
  CopyIconButton,
  useCopyToClipboard,
} from '@/components/CopyCodeButton';

const FILE_NAME = 'theme.config.ts';
const INSTALL_COMMAND = 'npm install @udixio/theme @udixio/tailwind';
const GUIDES = [
  { label: 'React', href: '/get-started/react' },
  { label: 'Angular', href: '/get-started/angular' },
  { label: 'Svelte', href: '/theme/introduction' },
];

const downloadFile = (name: string, content: string) => {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'text/typescript;charset=utf-8' }),
  );
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
};

const Step = ({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) => (
  <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
    <span
      aria-hidden="true"
      className="flex size-6 items-center justify-center rounded-full bg-secondary-container text-label-medium text-on-secondary-container"
    >
      {number}
    </span>
    <h3 className="text-title-medium text-on-surface">{title}</h3>
    <div className="col-start-2 grid grid-cols-[minmax(0,1fr)] gap-3">
      {children}
    </div>
  </li>
);

const codeClass =
  'overflow-auto rounded-2xl bg-surface-container-lowest p-4 font-mono text-body-small text-on-surface';

const CopyableCommand = ({ command }: { command: string }) => {
  const { copied, copy, liveRef } = useCopyToClipboard();
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-surface-container-lowest ps-4 pe-2">
      <code className="min-w-0 flex-1 overflow-x-auto py-3 font-mono text-body-small whitespace-nowrap text-on-surface">
        {command}
      </code>
      <CopyIconButton
        label="Copy the command"
        copied={copied}
        onCopy={() => void copy(command)}
      />
      <span ref={liveRef} className="sr-only" aria-live="polite" />
    </div>
  );
};

/** The composed theme as the file an application needs, and what to do with it. */
export const ThemeCodeDialog = ({
  draft,
  open,
  onOpenChange,
}: {
  draft: ThemeDraft;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { copied, copy, liveRef } = useCopyToClipboard();
  const source = themeConfigSource(draft);

  return (
    <Dialog
      title="Use this theme in your app"
      open={open}
      onOpenChange={onOpenChange}
      actions={
        <Button
          size="small"
          variant="text"
          label="Done"
          onClick={() => onOpenChange(false)}
        />
      }
    >
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <Step number={1} title="Install the theme packages">
          <CopyableCommand command={INSTALL_COMMAND} />
        </Step>
        <Step number={2} title={`Add ${FILE_NAME} at the root of your project`}>
          <pre
            tabIndex={0}
            aria-label={FILE_NAME}
            className={`max-h-72 ${codeClass}`}
          >
            <code>{source}</code>
          </pre>
          <div className="flex flex-wrap gap-2">
            <Button
              autoFocus
              size="small"
              icon={copied ? iCheck : iContentCopy}
              label={copied ? 'Copied' : 'Copy the file'}
              onClick={() => void copy(source)}
            />
            <Button
              size="small"
              variant="tonal"
              icon={iDownload}
              label="Download"
              onClick={() => downloadFile(FILE_NAME, source)}
            />
            <span ref={liveRef} className="sr-only" aria-live="polite" />
          </div>
        </Step>
        <Step number={3} title="Connect it to your build">
          <p>
            The guide of your framework shows the few lines that turn this file
            into your styles.
          </p>
          <div className="flex flex-wrap gap-2">
            {GUIDES.map(({ label, href }) => (
              <Button
                key={label}
                size="small"
                variant="outlined"
                label={label}
                href={href}
              />
            ))}
          </div>
        </Step>
      </ol>
    </Dialog>
  );
};

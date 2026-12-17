// The Vite plugin that keeps the journal of the project's file changes (changes.ts): while the dev server runs, every
// file it sees change, appear or disappear is appended to `.udixio/changes.log`, so that the design agent learns what
// was edited outside its work without reading the code again. In vite.config: `plugins: [udixioChanges()]`.
import { recordChange, recordWatcherStart, type ChangeEvent } from './changes';

/** What the plugin uses of Vite's dev server: its root and its file watcher. */
interface DevServer {
  readonly config: { readonly root: string };
  readonly watcher: {
    on(event: ChangeEvent, listener: (file: string) => void): unknown;
  };
}

/** The plugin, typed as the fields Vite reads, so that the package does not depend on Vite. */
export interface UdixioChangesPlugin {
  readonly name: string;
  readonly apply: 'serve';
  configureServer(server: DevServer): Promise<void>;
}

export function udixioChanges(): UdixioChangesPlugin {
  return {
    name: 'udixio-changes',
    apply: 'serve',
    async configureServer(server) {
      const project = server.config.root;
      await recordWatcherStart(project);
      for (const event of ['change', 'add', 'unlink'] as const)
        server.watcher.on(event, (file) => {
          void recordChange(project, event, file).catch(() => undefined);
        });
    },
  };
}

export default udixioChanges;

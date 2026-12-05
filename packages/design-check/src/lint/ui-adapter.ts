import type { UiAdapter } from './rule';
import { readManifest } from '../manifest';

/** The Udixio UI adapters, and the controls each offers in place of the native ones. */
const UI_ADAPTERS: readonly UiAdapter[] = [
  { packageName: '@udixio/ui-react', actionControls: ['Button', 'IconButton'] },
];

/** The dependency fields of a package.json that say what a project installs. */
const DEPENDENCY_FIELDS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
] as const;

/** The Udixio UI adapter the project depends on, or null when it has none (or no readable package.json). */
export async function detectUiAdapter(
  projectDir: string,
): Promise<UiAdapter | null> {
  const manifest = await readManifest(projectDir);
  if (manifest === null) return null;
  const installed = new Set(
    DEPENDENCY_FIELDS.flatMap((field) => Object.keys(manifest[field] ?? {})),
  );
  return (
    UI_ADAPTERS.find((adapter) => installed.has(adapter.packageName)) ?? null
  );
}

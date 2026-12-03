import { atom } from 'nanostores';

export type ExampleFramework = 'html' | 'react' | 'angular' | 'svelte';

/** Every framework the documentation can show, in display order. */
export const EXAMPLE_FRAMEWORKS: readonly ExampleFramework[] = ['html', 'react', 'angular', 'svelte'];

/** The language a framework's code is shown in: the highlighter's, and the extension of its example file (one word for both). */
export type CodeLanguage = 'html' | 'tsx' | 'ts' | 'svelte';

export const FRAMEWORK_LANGUAGE: Record<ExampleFramework, CodeLanguage> = {
  html: 'html',
  react: 'tsx',
  angular: 'ts',
  svelte: 'svelte',
};

export const EXAMPLE_FRAMEWORK_STORAGE_KEY =
  'udixio:docs:preferred-example-framework';

export const preferredExampleFrameworkStore = atom<ExampleFramework>('react');

let browserPreferenceInitialized = false;

function isExampleFramework(value: unknown): value is ExampleFramework {
  return (EXAMPLE_FRAMEWORKS as readonly unknown[]).includes(value);
}

function readStoredPreference(): ExampleFramework | undefined {
  if (typeof window === 'undefined') return undefined;

  try {
    const storedValue = window.localStorage.getItem(
      EXAMPLE_FRAMEWORK_STORAGE_KEY,
    );
    return isExampleFramework(storedValue) ? storedValue : undefined;
  } catch {
    return undefined;
  }
}

export function initializeExampleFrameworkPreference(): void {
  if (typeof window === 'undefined' || browserPreferenceInitialized) return;

  browserPreferenceInitialized = true;

  const storedPreference = readStoredPreference();
  if (storedPreference) {
    preferredExampleFrameworkStore.set(storedPreference);
  }

  window.addEventListener('storage', (event) => {
    if (
      event.key === EXAMPLE_FRAMEWORK_STORAGE_KEY &&
      isExampleFramework(event.newValue)
    ) {
      preferredExampleFrameworkStore.set(event.newValue);
    }
  });
}

export function setPreferredExampleFramework(
  framework: ExampleFramework,
): void {
  preferredExampleFrameworkStore.set(framework);

  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(EXAMPLE_FRAMEWORK_STORAGE_KEY, framework);
  } catch {
    // Storage may be unavailable in privacy-restricted browser contexts.
  }
}

export function resolveExampleFramework(
  preferredFramework: ExampleFramework,
  availableFrameworks: readonly ExampleFramework[],
): ExampleFramework | undefined {
  return availableFrameworks.includes(preferredFramework)
    ? preferredFramework
    : availableFrameworks[0];
}

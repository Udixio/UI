/** React is the reference adapter: the images of the others are compared with its own. */
export const frameworks = ['react', 'angular', 'svelte'] as const;

export type Framework = (typeof frameworks)[number];

// Shared by the commands of `vite.config.mts`, which answer the probe, and by `module-loads.ts`, which asks it from the page.

/** The address a page asks to know whether its requests are intercepted. The dev server has nothing there. */
export const INTERCEPTION_PROBE = '/__module-load-probe';

/** The status an intercepted probe is answered with, which the dev server never gives. */
export const INTERCEPTED_STATUS = 204;

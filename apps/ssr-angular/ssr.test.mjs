import { testSsrApp } from '@udixio/ssr-support';

testSsrApp({
  name: 'Angular',
  server: {
    command: process.execPath,
    args: ['dist/ssr-angular/server/server.mjs'],
    cwd: import.meta.dirname,
  },
  // Angular sets an `[innerHTML]` binding again when it hydrates, and the icons are one.
  rewritten: 'svg',
});

import { testSsrApp } from '@udixio/ssr-support';

testSsrApp({
  name: 'SvelteKit',
  server: {
    command: process.execPath,
    args: ['dist'],
    cwd: import.meta.dirname,
  },
});

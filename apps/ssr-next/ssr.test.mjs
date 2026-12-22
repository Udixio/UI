import { testSsrApp } from '@udixio/ssr-support';

testSsrApp({
  name: 'Next.js',
  server: {
    command: process.execPath,
    args: ['node_modules/next/dist/bin/next', 'start'],
    cwd: import.meta.dirname,
  },
});

#!/usr/bin/env node
import { dispatch } from './dispatch';
import { exitAfterGrace } from './exit-guard';

dispatch(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
  exitAfterGrace(code);
});

#!/usr/bin/env node
import { dispatch } from './dispatch';

dispatch(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
});

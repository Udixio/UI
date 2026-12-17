// Measures every screen run of the arms A, B and C. Step 1's entry point of step 0's collect.mjs.
// Run: node scripts/collect.mjs [--only <brand>/<arm>/<screen>]
// The reference set: node scripts/collect.mjs --set ref [--only <reference>/<arm>/<page>], which
// measures runs-ref/ into shots-ref/ and log-ref/.
import { runCli } from '../../design-agent-step0/scripts/collect.mjs';
import { setOptions } from './experiment.mjs';

const { options, args } = setOptions(process.argv.slice(2), 'collect');
await runCli(args, options);

// The six captures of a run, into shots/<brand>/<arm>/<screen>/ by default. Step 1's entry point of step 0's capture.mjs.
// Run: node scripts/capture.mjs [--set ref] <runDir> [outDir]. With --set ref the default outDir is
// shots-ref/<reference>/<arm>/<page>/. It uses port 5199: one capture at a time.
import { runCli } from '../../design-agent-step0/scripts/capture.mjs';
import { setOptions } from './experiment.mjs';

const { options, args } = setOptions(process.argv.slice(2), 'capture');
await runCli(args, options);

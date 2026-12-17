// The deterministic checks of a run. Step 1's entry point of step 0's check-run.mjs.
// Run: node scripts/check-run.mjs [--set ref] <runDir>; the run says which set it is in, so --set is ignored.
import { runCli } from '../../design-agent-step0/scripts/check-run.mjs';
import { parseSet } from './experiment.mjs';

await runCli(parseSet(process.argv.slice(2)).args);

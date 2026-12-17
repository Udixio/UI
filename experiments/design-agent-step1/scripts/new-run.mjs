// Creates runs/<brand>/<arm>/<screen>/ from the brand and its kit of the arm. Step 1's entry point of step 0's new-run.mjs.
// Run: node scripts/new-run.mjs <brand> <arm> <screen>
// The reference set: node scripts/new-run.mjs --set ref <reference> <P|N> <home|key>, which creates
// runs-ref/<reference>/<arm>/<page>/ with the reference's kit (arm P only) and head.html.
import { runCli } from '../../design-agent-step0/scripts/new-run.mjs';
import { setOptions } from './experiment.mjs';

const { options, args } = setOptions(process.argv.slice(2), 'run');
runCli(args, options);

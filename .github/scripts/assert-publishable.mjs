// Checks, before a stable release publishes anything, that npm lets this workflow publish every package of the release. npm trusts a
// workflow package by package, and a trusted publisher cannot create a package: one that is missing, or that does not trust the
// workflow, would leave the release half published. Run from a job with `id-token: write`, with the package names, comma-separated.
import { pathToFileURL } from 'node:url';

const REGISTRY = 'https://registry.npmjs.org';

/**
 * Asks npm for a publish token for each package, as the package manager does when it publishes. The tokens are dropped.
 * @param {string[]} names - The packages.
 * @param {string} idToken - The OIDC token of the job, for npm.
 * @param {typeof fetch} request - The fetch to use.
 * @returns {Promise<string[]>} One line for each package npm refuses, with its answer.
 */
export async function refusedPackages(names, idToken, request = fetch) {
  const refused = [];
  for (const name of names) {
    const response = await request(
      `${REGISTRY}/-/npm/v1/oidc/token/exchange/package/${name.replace('/', '%2f')}`,
      { method: 'POST', headers: { Authorization: `Bearer ${idToken}` } },
    );
    if (!response.ok)
      refused.push(`${name}: ${response.status} ${await response.text()}`);
  }
  return refused;
}

/** The OIDC token GitHub gives the job for npm. */
async function idTokenForNpm() {
  const {
    ACTIONS_ID_TOKEN_REQUEST_URL: url,
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: token,
  } = process.env;
  if (!url || !token)
    throw new Error('No OIDC token here: the job needs `id-token: write`.');
  const response = await fetch(`${url}&audience=npm:registry.npmjs.org`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok)
    throw new Error(`GitHub gave no OIDC token: ${response.status}`);
  return (await response.json()).value;
}

async function main() {
  const names = (process.argv[2] ?? '').split(',').filter(Boolean);
  if (names.length === 0) throw new Error('No package to check.');
  const refused = await refusedPackages(names, await idTokenForNpm());
  if (refused.length > 0) {
    console.error(
      `npm refuses ${refused.length} of ${names.length} packages, nothing was published:\n${refused.join('\n')}\n` +
        'For each one, an owner of the npm scope runs: bash scripts/create-npm-package.sh <package>',
    );
    process.exit(1);
  }
  console.log(`npm lets this workflow publish the ${names.length} packages.`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();

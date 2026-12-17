// What a conversation of the lab cost: read from the turns/ folder that `lab.mjs converse` writes (NN.json for the
// agent's turn, NN.sim.json and NN.sim.md for the simulated user's answer, NN.view.json for the pictures of the page
// the user was shown), it gives the number of turns, the agent's working time, steps and cost, the user's cost, and how
// many times the user was shown the page and sent it back.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TURNS_DIR } from './lab.mjs';
import { parseReply } from './lab-simulator.mjs';

const TURN_FILE = /^(\d+)\.json$/;
const MS_PER_MINUTE = 60000;
// The answer by which the simulated user accepts what they were shown, with nothing to change: the word the briefs of
// the lab give for it. Another brief's word goes in the `accept` option.
export const ACCEPT_REPLY = /^oui\.?$/i;

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error('cannot read ' + path + ': ' + error.message);
  }
}

async function readText(path) {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// The turns of the conversation in labDir, in order: { turn, agent, user, reply, pictures }, where agent and user are
// the results of the two `claude -p` calls (null when the file is missing) and pictures the number of pictures shown.
export async function readRunTurns(labDir) {
  const dir = join(labDir, TURNS_DIR);
  const names = (await readdir(dir))
    .filter((name) => TURN_FILE.test(name))
    .sort();
  if (names.length === 0) throw new Error('no turn in ' + dir);
  return Promise.all(
    names.map(async (name) => {
      const prefix = join(dir, name.match(TURN_FILE)[1]);
      const view = await readJson(prefix + '.view.json');
      return {
        turn: Number(name.match(TURN_FILE)[1]),
        agent: await readJson(prefix + '.json'),
        user: await readJson(prefix + '.sim.json'),
        reply: await readText(prefix + '.sim.md'),
        pictures: view?.pictures?.length ?? 0,
      };
    }),
  );
}

// The cost of a list of `claude -p` results: a resumed session reports its cost so far, so each session counts once,
// for its highest figure.
export function sessionsCost(results) {
  const bySession = new Map();
  for (const result of results) {
    if (!result || typeof result.total_cost_usd !== 'number') continue;
    const key = result.session_id ?? Symbol('no session');
    bySession.set(
      key,
      Math.max(bySession.get(key) ?? 0, result.total_cost_usd),
    );
  }
  return [...bySession.values()].reduce((sum, cost) => sum + cost, 0);
}

const sum = (results, field) =>
  results.reduce((total, result) => total + (result?.[field] ?? 0), 0);

// The efficiency of a conversation, from its turns. A page view is a turn after which the user was shown pictures of
// the page; it is a return when the user's answer is neither the acceptance nor the end of the conversation.
export function efficiency(turns, { accept = ACCEPT_REPLY } = {}) {
  const agents = turns.map((turn) => turn.agent);
  const users = turns.map((turn) => turn.user);
  const views = turns.filter((turn) => turn.pictures > 0);
  const returns = views.filter((turn) => {
    if (turn.reply === null) return false;
    const { done, reply } = parseReply(turn.reply);
    return !done && !accept.test(reply);
  });
  return {
    turns: turns.length,
    agentMinutes: sum(agents, 'duration_ms') / MS_PER_MINUTE,
    agentSteps: sum(agents, 'num_turns'),
    agentCostUsd: sessionsCost(agents),
    userMinutes: sum(users, 'duration_ms') / MS_PER_MINUTE,
    userCostUsd: sessionsCost(users),
    pageViews: views.length,
    pageReturns: returns.length,
  };
}

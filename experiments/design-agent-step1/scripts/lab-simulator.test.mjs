// The user simulator: its claude call (one Sonnet turn, no tools, its fixed system text), the input it is given, and the
// reading of its reply, with the claude call replaced by a recorder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  askSimulator,
  buildSimulatorArgs,
  buildSimulatorInput,
  CUT_NOTICE,
  parseReply,
  SHARED_FILE_LIMIT,
  SIMULATOR_MODEL,
  SIMULATOR_PROMPT_FILE,
  simulatorFolder,
} from './lab-simulator.mjs';

const valueOf = (args, flag) => args[args.indexOf(flag) + 1];

test('the simulator is one Sonnet turn with no tools, its system text, and the project settings only', () => {
  const args = buildSimulatorArgs('Be the client.');
  assert.equal(SIMULATOR_MODEL, 'sonnet');
  assert.equal(valueOf(args, '--model'), 'sonnet');
  assert.equal(valueOf(args, '--tools'), '');
  assert.equal(valueOf(args, '--system-prompt'), 'Be the client.');
  assert.equal(valueOf(args, '--setting-sources'), 'project,local');
  assert.equal(args.includes('-p'), true);
  for (const flag of [
    '--resume',
    '--allowedTools',
    '--plugin-dir',
    '--add-dir',
  ])
    assert.equal(args.includes(flag), false, flag);
});

test('the system text of the simulator is the protocol file, which says how to answer, when the brief is silent and DONE', async () => {
  const text = await readFile(SIMULATOR_PROMPT_FILE, 'utf8');
  assert.match(text, /je ne sais pas, choisissez/);
  assert.match(text, /DONE/);
  assert.match(text, /brief/);
});

test("the simulator input holds the brief, the conversation so far, and the agent's latest message last", () => {
  const input = buildSimulatorInput({
    brief: 'Pavexa, French.',
    transcript: [
      { from: 'user', text: 'Build the page.' },
      { from: 'agent', text: 'What is the signature?' },
      { from: 'user', text: 'A colour field.' },
    ],
    message: 'Here is the plan. Approve?',
  });
  const at = [
    'Pavexa, French.',
    'Build the page.',
    'What is the signature?',
    'A colour field.',
    'Here is the plan. Approve?',
  ].map((text) => input.indexOf(text));
  assert.ok(
    at.every((index) => index >= 0),
    'every part is in the input',
  );
  assert.deepEqual(
    at,
    [...at].sort((a, b) => a - b),
  );
  assert.match(input, /You wrote:/);
  assert.match(input, /The agent wrote:/);
  assert.match(input, /DONE/);
});

test('a reply of DONE alone ends the conversation, and any other reply is an answer', () => {
  assert.deepEqual(parseReply(' DONE\n'), { done: true, reply: 'DONE' });
  assert.equal(parseReply('DONE.').done, true);
  assert.deepEqual(parseReply("Oui, c'est bon."), {
    done: false,
    reply: "Oui, c'est bon.",
  });
  assert.equal(parseReply('DONE, merci').done, false);
  assert.deepEqual(parseReply(undefined), { done: false, reply: '' });
});

test('the simulator call reads the reply from the CLI JSON, and reports a call that failed', async () => {
  const calls = [];
  const answer =
    (stdout, code = 0) =>
    async (args, options) => {
      calls.push({ args, ...options });
      return { code, stdout, stderr: '' };
    };
  const ok = await askSimulator({
    brief: 'Brief.',
    transcript: [],
    message: 'Approve?',
    systemPrompt: 'System.',
    cwd: '/lab',
    spawnFn: answer(JSON.stringify({ is_error: false, result: 'Oui.' })),
  });
  assert.equal(ok.reply, 'Oui.');
  assert.equal(ok.done, false);
  assert.equal(ok.isError, false);
  assert.equal(calls[0].cwd, '/lab');
  assert.match(calls[0].input, /Approve\?/);
  assert.equal(valueOf(calls[0].args, '--system-prompt'), 'System.');
  const done = await askSimulator({
    brief: 'Brief.',
    transcript: [],
    message: 'Final report.',
    systemPrompt: 'System.',
    cwd: '/lab',
    spawnFn: answer(JSON.stringify({ is_error: false, result: 'DONE' })),
  });
  assert.equal(done.done, true);
  const failed = await askSimulator({
    brief: 'Brief.',
    transcript: [],
    message: 'Approve?',
    systemPrompt: 'System.',
    cwd: '/lab',
    spawnFn: answer('not json', 1),
  });
  assert.equal(failed.isError, true);
});

test('the simulator input without files is what it was, and the files of the agent sit after its message and before the reply line', () => {
  const plain = buildSimulatorInput({
    brief: 'Brief.',
    transcript: [],
    message: 'Approve?',
  });
  assert.equal(
    plain,
    [
      '## The brief (your only source)',
      'Brief.',
      '## The conversation so far',
      '(nothing yet)',
      "## The agent's latest message",
      'Approve?',
      "Reply now: your answer in the brief's language, or DONE.",
    ].join('\n\n'),
  );
  assert.equal(
    buildSimulatorInput({
      brief: 'Brief.',
      transcript: [],
      message: 'Approve?',
      files: [],
    }),
    plain,
  );
  const shared = buildSimulatorInput({
    brief: 'Brief.',
    transcript: [],
    message: 'Approve?',
    files: [
      { path: 'design/content/z.md', text: 'Zed.' },
      { path: 'design/content/a.md', text: 'Alpha.\nSecond line.' },
    ],
  });
  assert.equal(
    shared,
    [
      '## The brief (your only source)',
      'Brief.',
      '## The conversation so far',
      '(nothing yet)',
      "## The agent's latest message",
      'Approve?',
      [
        '## Files the agent gave you with this message',
        '### design/content/a.md\nAlpha.\nSecond line.',
        '### design/content/z.md\nZed.',
      ].join('\n\n'),
      "Reply now: your answer in the brief's language, or DONE.",
    ].join('\n\n'),
  );
});

test('a file longer than the limit is cut after SHARED_FILE_LIMIT characters, with the cut line; one at the limit is whole', () => {
  const at = (length) => 'a'.repeat(length);
  const input = (text) =>
    buildSimulatorInput({
      brief: 'Brief.',
      transcript: [],
      message: 'M',
      files: [{ path: 'f.md', text }],
    });
  assert.equal(SHARED_FILE_LIMIT, 40000);
  assert.ok(
    input(at(SHARED_FILE_LIMIT)).includes(
      at(SHARED_FILE_LIMIT) + '\n\nReply now',
    ),
  );
  assert.equal(input(at(SHARED_FILE_LIMIT)).includes(CUT_NOTICE), false);
  const long = input(at(SHARED_FILE_LIMIT + 1));
  assert.ok(
    long.includes(at(SHARED_FILE_LIMIT) + '\n' + CUT_NOTICE + '\n\nReply now'),
  );
  assert.equal(long.includes(at(SHARED_FILE_LIMIT + 1)), false);
});

test('askSimulator gives the files to the simulator input', async () => {
  let sent = null;
  await askSimulator({
    brief: 'Brief.',
    transcript: [],
    message: 'Here is the page.',
    files: [{ path: 'design/content/brief.md', text: 'Copy for the hero.' }],
    systemPrompt: 'System.',
    cwd: '/lab',
    spawnFn: async (args, options) => {
      sent = options.input;
      return {
        code: 0,
        stdout: JSON.stringify({ result: 'DONE' }),
        stderr: '',
      };
    },
  });
  assert.match(
    sent,
    /## Files the agent gave you with this message\n\n### design\/content\/brief\.md\nCopy for the hero\./,
  );
});

test('the simulator is given the Read tool when it has pictures of the page, and no tool when it has none', () => {
  const pictures = [
    {
      path: '/lab/client-view/02/page-390.png',
      what: 'the whole page, top to bottom',
    },
  ];
  assert.equal(
    valueOf(buildSimulatorArgs('S', { pictures }), '--tools'),
    'Read',
  );
  assert.equal(
    valueOf(buildSimulatorArgs('S', { pictures: [] }), '--tools'),
    '',
  );
  assert.equal(valueOf(buildSimulatorArgs('S'), '--tools'), '');
  assert.equal(
    valueOf(buildSimulatorArgs('S', { pictures }), '--setting-sources'),
    'project,local',
  );
});

test('the pictures of the page come after the files and before the reply line, one line each, with the instruction to open them', () => {
  const input = buildSimulatorInput({
    brief: 'Brief.',
    transcript: [],
    message: 'Look at the page.',
    files: [{ path: 'design/content/a.md', text: 'Alpha.' }],
    view: {
      pictures: [
        {
          path: '/lab/client-view/02/first-screen-390x844.png',
          what: 'the first screen, as the page opens',
        },
        {
          path: '/lab/client-view/02/page-390.png',
          what: 'the whole page, top to bottom',
        },
      ],
      error: null,
    },
  });
  assert.equal(
    input,
    [
      '## The brief (your only source)',
      'Brief.',
      '## The conversation so far',
      '(nothing yet)',
      "## The agent's latest message",
      'Look at the page.',
      '## Files the agent gave you with this message\n\n### design/content/a.md\nAlpha.',
      [
        '## The page as it is now (pictures taken in a browser after this message)',
        [
          '- /lab/client-view/02/first-screen-390x844.png: the first screen, as the page opens',
          '- /lab/client-view/02/page-390.png: the whole page, top to bottom',
        ].join('\n'),
        'Open each of these pictures with the Read tool before you answer.',
      ].join('\n\n'),
      "Reply now: your answer in the brief's language, or DONE.",
    ].join('\n\n'),
  );
});

test('without pictures and without a capture error the simulator input is what it was', () => {
  const plain = buildSimulatorInput({
    brief: 'Brief.',
    transcript: [],
    message: 'Approve?',
  });
  assert.equal(
    buildSimulatorInput({
      brief: 'Brief.',
      transcript: [],
      message: 'Approve?',
      view: { pictures: [], error: null },
    }),
    plain,
  );
  assert.equal(plain.includes('The page as it is now'), false);
});

test('a page view whose capture failed is one line in the section, and the simulator gets no tool', async () => {
  const input = buildSimulatorInput({
    brief: 'Brief.',
    transcript: [],
    message: 'Look at the page.',
    view: { pictures: [], error: 'the page server did not start' },
  });
  assert.ok(
    input.includes(
      '## The page as it is now (pictures taken in a browser after this message)\n\n' +
        'The page could not be opened in a browser after this message: the page server did not start\n\nReply now',
    ),
    input,
  );
  assert.equal(input.includes('Open each of these pictures'), false);
  let tools = null;
  await askSimulator({
    brief: 'Brief.',
    transcript: [],
    message: 'Look at the page.',
    view: { pictures: [], error: 'the page server did not start' },
    systemPrompt: 'System.',
    cwd: '/lab',
    spawnFn: async (args) => {
      tools = valueOf(args, '--tools');
      return {
        code: 0,
        stdout: JSON.stringify({ result: 'DONE' }),
        stderr: '',
      };
    },
  });
  assert.equal(tools, '');
});

test('the simulator runs in the folder of its pictures, and in the folder given when it has none', async () => {
  const runs = [];
  const spawnFn = async (args, options) => {
    runs.push(options.cwd);
    return { code: 0, stdout: JSON.stringify({ result: 'DONE' }), stderr: '' };
  };
  const common = {
    brief: 'Brief.',
    transcript: [],
    message: 'M',
    systemPrompt: 'System.',
    cwd: '/lab',
    spawnFn,
  };
  await askSimulator({
    ...common,
    view: {
      pictures: [
        { path: '/lab/client-view/02/first-screen-390x844.png', what: 'a' },
        { path: '/lab/client-view/02/page-390.png', what: 'b' },
      ],
    },
  });
  await askSimulator({ ...common, view: { pictures: [], error: 'x' } });
  await askSimulator(common);
  assert.deepEqual(runs, ['/lab/client-view/02', '/lab', '/lab']);
  assert.equal(simulatorFolder([], '/lab'), '/lab');
});

test('askSimulator gives the pictures to the simulator input and the Read tool with them', async () => {
  let sent = null;
  await askSimulator({
    brief: 'Brief.',
    transcript: [],
    message: 'Here is the page.',
    view: {
      pictures: [
        {
          path: '/lab/client-view/01/page-390.png',
          what: 'the whole page, top to bottom',
        },
      ],
      error: null,
    },
    systemPrompt: 'System.',
    cwd: '/lab',
    spawnFn: async (args, options) => {
      sent = { args, input: options.input };
      return {
        code: 0,
        stdout: JSON.stringify({ result: 'DONE' }),
        stderr: '',
      };
    },
  });
  assert.equal(valueOf(sent.args, '--tools'), 'Read');
  assert.match(
    sent.input,
    /## The page as it is now \(pictures taken in a browser after this message\)\n\n- \/lab\/client-view\/01\/page-390\.png: the whole page, top to bottom/,
  );
});

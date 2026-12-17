// The user simulator of a conversation with the design agent: one Sonnet turn with no tools, whose input is the brief
// and the conversation so far, and whose system text is protocol/user-simulator.md. It answers the agent from the
// brief, or replies DONE when the agent's message is its final report.
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const SIMULATOR_MODEL = 'sonnet';
export const SIMULATOR_PROMPT_FILE = resolve(
  here,
  '..',
  'protocol',
  'user-simulator.md',
);
// The simulator reads the project's settings only: no user plugin, hook or MCP server reaches it.
export const SIMULATOR_SETTING_SOURCES = 'project,local';

export const loadSimulatorPrompt = () =>
  readFile(SIMULATOR_PROMPT_FILE, 'utf8');

// The simulator reads the pictures of the page with the Read tool, and has no other tool.
export const PICTURE_TOOL = 'Read';
export const NO_TOOLS = '';

// The arguments of a simulator turn: with pictures, it may read them (--tools Read); without, it has no tool.
export function buildSimulatorArgs(systemPrompt, { pictures = [] } = {}) {
  return [
    '-p',
    '--model',
    SIMULATOR_MODEL,
    '--output-format',
    'json',
    '--tools',
    pictures.length > 0 ? PICTURE_TOOL : NO_TOOLS,
    '--system-prompt',
    systemPrompt,
    '--setting-sources',
    SIMULATOR_SETTING_SOURCES,
  ];
}

// The folder the simulator runs in: the folder of its pictures when it has some, so that its Read tool reaches nothing
// else; the folder given otherwise.
export function simulatorFolder(pictures, fallback) {
  return pictures.length > 0 ? dirname(pictures[0].path) : fallback;
}

const SPEAKER = { user: 'You wrote:', agent: 'The agent wrote:' };
// A file the agent gives with its message is shown up to this many characters, then a line says it was cut.
export const SHARED_FILE_LIMIT = 40000;
export const CUT_NOTICE = '[cut: the file is longer]';
const FILES_HEADING = '## Files the agent gave you with this message';

const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);

// The text of a file, cut after SHARED_FILE_LIMIT characters (code points) with the cut notice on the next line.
function shownText(text) {
  const characters = Array.from(text);
  if (characters.length <= SHARED_FILE_LIMIT) return text;
  return characters.slice(0, SHARED_FILE_LIMIT).join('') + '\n' + CUT_NOTICE;
}

// The section of the files the agent gave with its message: one ### block per file, sorted by path.
export function buildFilesSection(files) {
  const blocks = [...files]
    .sort(byPath)
    .map((file) => '### ' + file.path + '\n' + shownText(file.text));
  return [FILES_HEADING, ...blocks].join('\n\n');
}

// The page view of a turn: the pictures of the page taken after the agent's message, and the error when they could not
// be taken. A view with no error key has none; no view at all is a view with no picture and no error.
export function viewOf(view) {
  return { pictures: view?.pictures ?? [], error: view?.error ?? null };
}

// The section of the page as it is now: one line per picture, with its absolute path and what it shows, then the
// instruction to open them. When the page could not be captured, its one line says so instead.
export const PICTURES_HEADING =
  '## The page as it is now (pictures taken in a browser after this message)';
export const PICTURES_INSTRUCTION =
  'Open each of these pictures with the Read tool before you answer.';
export const CAPTURE_FAILED_LINE =
  'The page could not be opened in a browser after this message: ';

export function buildPicturesSection({ pictures, error }) {
  if (error !== null)
    return [PICTURES_HEADING, CAPTURE_FAILED_LINE + error].join('\n\n');
  const lines = pictures.map(
    (picture) => '- ' + picture.path + ': ' + picture.what,
  );
  return [PICTURES_HEADING, lines.join('\n'), PICTURES_INSTRUCTION].join(
    '\n\n',
  );
}

// The input of one simulator turn: the brief, the conversation so far (transcript entries { from, text }), the
// agent's latest message, the files given with that message (files: { path, text }, when there are any), the page view
// of that message (view: { pictures, error }, see viewOf: the section is shown when there are pictures or an error),
// and the instruction to reply.
export function buildSimulatorInput({
  brief,
  transcript,
  message,
  files = [],
  view = null,
}) {
  const page = viewOf(view);
  const history = transcript
    .map((entry) => SPEAKER[entry.from] + '\n' + entry.text.trim())
    .join('\n\n');
  return [
    '## The brief (your only source)',
    brief.trim(),
    '## The conversation so far',
    history || '(nothing yet)',
    "## The agent's latest message",
    message.trim(),
    ...(files.length > 0 ? [buildFilesSection(files)] : []),
    ...(page.pictures.length > 0 || page.error !== null
      ? [buildPicturesSection(page)]
      : []),
    "Reply now: your answer in the brief's language, or DONE.",
  ].join('\n\n');
}

// The reply of a simulator turn: DONE, alone, is the end of the conversation.
export function parseReply(text) {
  const reply = String(text ?? '').trim();
  return { done: /^DONE\.?$/.test(reply), reply };
}

function parseJson(stdout, code, stderr) {
  try {
    return JSON.parse(stdout);
  } catch {
    return {
      is_error: true,
      error: 'the CLI did not print JSON',
      exit_code: code,
      stdout,
      stderr,
    };
  }
}

// One simulator turn. spawnFn(args, { cwd, input }) is the claude call; cwd is the folder of the pictures when there are
// some, else the folder given. Resolves the prompt sent, the CLI's JSON, whether the call failed, and the reply (done
// when the reply is DONE).
export async function askSimulator({
  brief,
  transcript,
  message,
  files = [],
  view = null,
  systemPrompt,
  cwd,
  spawnFn,
}) {
  const page = viewOf(view);
  const prompt = buildSimulatorInput({
    brief,
    transcript,
    message,
    files,
    view: page,
  });
  const { code, stdout, stderr } = await spawnFn(
    buildSimulatorArgs(systemPrompt, { pictures: page.pictures }),
    { cwd: simulatorFolder(page.pictures, cwd), input: prompt },
  );
  const json = parseJson(stdout, code, stderr);
  const { done, reply } = parseReply(json.result);
  return {
    prompt,
    json,
    isError: Boolean(json.is_error) || code !== 0,
    done,
    reply,
  };
}

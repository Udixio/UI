import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';

const START_TIMEOUT = 60_000;

async function freePort() {
  const probe = createServer().listen(0);
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  await once(probe, 'close');
  return port;
}

/**
 * Starts the production server of an app on a free port, which it reads from `PORT`, and waits until it answers.
 * `errors()` is what the server wrote on its error output: a framework may log a failed render and still answer 200.
 */
export async function startServer({ command, args, cwd }) {
  const port = await freePort();
  const url = `http://localhost:${port}`;
  const server = spawn(command, args, {
    cwd,
    env: { ...process.env, NODE_ENV: 'production', PORT: String(port) },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let errors = '';
  server.stderr.on('data', (data) => (errors += data));
  const exited = once(server, 'exit');

  const stop = async () => {
    server.kill();
    await exited;
  };

  const deadline = Date.now() + START_TIMEOUT;
  for (;;) {
    if (server.exitCode !== null)
      throw new Error(`The server stopped before it answered:\n${errors}`);
    if (Date.now() > deadline) {
      await stop();
      throw new Error(
        `The server did not answer in ${START_TIMEOUT} ms:\n${errors}`,
      );
    }
    try {
      await fetch(url);
      return { url, errors: () => errors, stop };
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

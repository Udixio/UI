// A free TCP port, as the system reports it: a server that listens on port 0 is given one, and closed at once.
import { createServer } from 'node:net';

// A port the system reports free, from a server it assigns one to and that is closed at once.
export function freePort() {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, () => {
      const { port } = server.address();
      server.close((error) => (error ? reject(error) : resolvePort(port)));
    });
  });
}

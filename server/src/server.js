import http from 'node:http';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { initSocket } from './services/socket.js';

async function main() {
  await connectDB();
  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);
  server.listen(env.port, () => console.log(`Sahulat API + Socket.IO listening on port ${env.port}`));
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

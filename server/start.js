import 'dotenv/config';
import { createServer } from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { initializeDatabase } from './models.js';

const development = process.argv.includes('--dev');
const port = Number(process.env.PORT || 4173);
const app = createApp({ development });
const server = createServer(app);
let database;
let vite;

async function stop() {
  if (server.listening) await new Promise(resolve => server.close(resolve));
  await vite?.close();
  await mongoose.disconnect();
  await database?.stop();
}

try {
  if (process.argv.includes('--temporary')) {
    const { MongoMemoryServer } = await import('mongodb-memory-server-core');
    database = await MongoMemoryServer.create();
    console.log('Temporary database. Data will be discarded on exit.');
  }
  await initializeDatabase(database?.getUri() || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kitroom');
  if (development) {
    const { createServer: createVite } = await import('vite');
    vite = await createVite({ server: { middlewareMode: true, hmr: { server } } });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  console.log('Kitroom is ready at http://127.0.0.1:' + port);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop);
} catch (error) {
  console.error('Startup failed (' + error.name + '). Check MongoDB and PORT, or try npm run dev:temp.');
  await stop();
  process.exitCode = 1;
}

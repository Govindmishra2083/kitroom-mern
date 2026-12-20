import express from 'express';
import helmet from 'helmet';
import { assets } from './assets.js';
import { auth } from './auth.js';
import { handleError, Problem } from './errors.js';

export function createApp({ development = false } = {}) {
  const app = express();
  app.use(helmet({
    contentSecurityPolicy: development ? false : { directives: { upgradeInsecureRequests: null } },
    strictTransportSecurity: process.env.SECURE_COOKIE === 'true',
  }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    // A custom header on writes requires a same-origin JS client. No CORS opt-in.
    if (!['GET', 'HEAD'].includes(req.method) && req.get('X-Kitroom') !== '1') {
      throw new Problem(403, 'Missing desk request header.');
    }
    next();
  }, express.json({ limit: '12kb' }));
  app.use('/api/auth', auth);
  app.use('/api/assets', assets);
  app.use('/api', (_req, _res, next) => next(new Problem(404, 'API route not found.')));
  app.use(handleError);
  return app;
}

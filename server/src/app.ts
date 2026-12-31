import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { ZodError } from 'zod';
import type { Db } from './db/client.js';
import { requireUser, type Authenticator } from './auth.js';
import { HttpError } from './errors.js';
import type { Model } from './gemini.js';
import { apiRoutes } from './routes.js';

export function createApp(db: Db, authenticate: Authenticator, allowedOrigins: string[], model: Model | null = null) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : true }));
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: db.kind });
  });
  app.use('/api', requireUser(authenticate, db), apiRoutes(db, model));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: 'Invalid input', details: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
    } else if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
    } else {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  });
  return app;
}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { attachSessionUser } from './middleware/auth.js';
import applicationsRouter from './routes/applications.js';
import authRouter from './routes/auth.js';
import jobsRouter from './routes/jobs.js';
import notificationsRouter from './routes/notifications.js';
import profilesRouter from './routes/profiles.js';
import reviewsRouter from './routes/reviews.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || config.clientOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(attachSessionUser);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'WorkConnect API' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/profiles', profilesRouter);
  app.use('/api/jobs', jobsRouter);
  app.use('/api/applications', applicationsRouter);
  app.use('/api/reviews', reviewsRouter);
  app.use('/api/notifications', notificationsRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const errorObj = err as { status?: number; message?: string; code?: string };
    const status = errorObj.status && errorObj.status >= 400 && errorObj.status < 600 ? errorObj.status : 500;

    if (errorObj.code === '23505' || errorObj.message?.includes('UNIQUE constraint failed')) {
      res.status(409).json({ error: 'This record already exists.' });
      return;
    }

    if (status >= 500) {
      console.error('Unhandled server error:', err);
      res.status(500).json({ error: 'An internal server error occurred. Please try again.' });
      return;
    }

    res.status(status).json({ error: errorObj.message || 'Request failed.' });
  });

  return app;
}

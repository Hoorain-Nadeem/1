import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { sanitize } from './middleware/sanitize.js';
import { csrfGuard } from './middleware/csrf.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import providerRoutes from './routes/providers.js';
import bookingRoutes from './routes/bookings.js';
import walletRoutes from './routes/wallet.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';
import publicRoutes from './routes/public.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Behind Vercel / a load balancer: trust the first proxy so req.ip and secure cookies are correct.
  app.set('trust proxy', 1);
  app.use(helmet());
  // credentials: true lets the browser send and receive the session cookie.
  app.use(cors({ origin: env.clientOrigins, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(sanitize);
  if (env.nodeEnv !== 'test') app.use(morgan('dev'));

  // Authenticated responses must never be stored by a CDN or the browser cache.
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', csrfGuard);

  app.get('/api/health', (_req, res) =>
    res.json({
      ok: true,
      db: ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown',
      cookieSecure: env.cookieSecure,
      allowedOrigins: env.clientOrigins, // helps to spot a wrong CLIENT_ORIGIN
    })
  );
  app.use('/api/auth', authRoutes);
  app.use('/api', catalogRoutes);
  app.use('/api/providers', providerRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/wallet', walletRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/public', publicRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

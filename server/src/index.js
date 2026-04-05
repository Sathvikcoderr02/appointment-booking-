import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { authRouter } from './routes/auth.js';
import { providersRouter } from './routes/providers.js';
import { appointmentsRouter } from './routes/appointments.js';
import { favoritesRouter } from './routes/favorites.js';
import { waitlistRouter } from './routes/waitlist.js';
import { notificationsRouter } from './routes/notifications.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Always load server/.env (not dependent on shell cwd)
dotenv.config({ path: path.join(__dirname, '../.env') });

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use('/api/auth', authRouter);
app.use('/api/providers', providersRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/favorites', favoritesRouter);
app.use('/api/waitlist', waitlistRouter);
app.use('/api/notifications', notificationsRouter);

const port = Number(process.env.PORT) || 3000;

async function main() {
  if (!process.env.MONGODB_URI?.trim()) {
    console.error(
      'Missing MONGODB_URI. Create server/.env (copy from .env.example) and set your Atlas connection string.'
    );
    process.exit(1);
  }
  if (!process.env.JWT_SECRET?.trim()) {
    console.error(
      'Missing JWT_SECRET. Add a long random string to server/.env (see .env.example).'
    );
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

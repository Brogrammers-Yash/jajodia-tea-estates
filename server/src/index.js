import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import mongoose from 'mongoose';
import router from './routes.js';
import { login, loginLimiter, requireAuth } from './auth.js';

const missing = ['MONGODB_URI', 'ADMIN_PASSWORD', 'JWT_SECRET'].filter((k) => !process.env[k]);
if (missing.length) {
  console.error('Missing settings in server/.env: ' + missing.join(', '));
  console.error('Copy server/.env.example to server/.env and fill it in.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '200kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.post('/api/login', loginLimiter, login);
app.use('/api', requireAuth, router);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// In production the server also serves the built React site from client/dist.
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '../../client/dist');
if (fs.existsSync(path.join(dist, 'index.html'))) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const port = Number(process.env.PORT) || 5000;
try {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');
} catch (err) {
  console.error('Could not connect to MongoDB: ' + err.message);
  process.exit(1);
}
app.listen(port, () => console.log('Jajodia Tea Estates is running on http://localhost:' + port));

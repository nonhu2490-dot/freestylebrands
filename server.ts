import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createApiApp } from './server-api';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

const app = createApiApp();

if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
  app.use(express.static(DIST_DIR, { maxAge: '1h' }));
  app.get('*', (_req, res) => {
    res.sendFile(path.resolve(DIST_DIR, 'index.html'));
  });
}

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FREESTYLE BRANDS server running on port ${PORT}`);
  });
}

export default app;

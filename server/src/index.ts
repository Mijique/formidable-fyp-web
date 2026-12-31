import 'dotenv/config';
import { mkdirSync } from 'node:fs';
import { createApp } from './app.js';
import { pgliteDb, postgresDb, type Db } from './db/client.js';
import { migrateAndSeed } from './db/seed.js';
import { geminiModel } from './gemini.js';
import { devAuthenticator, firebaseAuthenticator, type Authenticator } from './auth.js';

const port = Number(process.env.PORT ?? 8787);
const production = process.env.NODE_ENV === 'production';

async function main() {
  // Supabase when DATABASE_URL is set, otherwise a local embedded Postgres in ./.data
  let db: Db;
  if (process.env.DATABASE_URL) {
    db = postgresDb(process.env.DATABASE_URL);
  } else {
    mkdirSync('./.data', { recursive: true });
    db = await pgliteDb('./.data/pglite');
  }
  await migrateAndSeed(db);

  let auth: Authenticator;
  if (process.env.FIREBASE_PROJECT_ID) {
    auth = firebaseAuthenticator(process.env.FIREBASE_PROJECT_ID);
  } else if (!production) {
    console.warn('FIREBASE_PROJECT_ID not set: using the local development user (no sign-in).');
    auth = devAuthenticator;
  } else {
    throw new Error('FIREBASE_PROJECT_ID is required in production');
  }

  const origins = (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const model = process.env.GEMINI_API_KEY ? geminiModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined) : null;
  if (!model) console.warn('GEMINI_API_KEY not set: Dobby is off, everything else works.');
  createApp(db, auth, origins, model).listen(port, () => {
    console.log(`Formidable API on http://localhost:${port} (database: ${db.kind})`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

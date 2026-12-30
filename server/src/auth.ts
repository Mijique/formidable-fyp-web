import type { NextFunction, Request, Response } from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { Db } from './db/client.js';

export interface AuthUser {
  uid: string;
  name: string | null;
  picture: string | null;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

/** Turns the request into a user, or returns null when it is not signed in. */
export type Authenticator = (req: Request) => Promise<AuthUser | null>;

/**
 * Firebase Auth: the web app signs in with Firebase and sends the ID token as "Authorization: Bearer ...".
 * Verifying a token only needs the project ID (Google's public keys), no service account file.
 */
export function firebaseAuthenticator(projectId: string): Authenticator {
  if (getApps().length === 0) initializeApp({ projectId });
  return async (req) => {
    const header = req.header('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return null;
    try {
      const decoded = await getAuth().verifyIdToken(token);
      return { uid: decoded.uid, name: decoded.name ?? null, picture: decoded.picture ?? null };
    } catch {
      return null;
    }
  };
}

/** Local development before Firebase is set up: everyone is the same local user. */
export const devAuthenticator: Authenticator = async () => ({ uid: 'local-user', name: 'Athlete', picture: null });

/** Rejects unsigned requests and makes sure the user has a row in the users table. */
export function requireUser(authenticate: Authenticator, db: Db) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = await authenticate(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    // The sign-in name and photo only fill gaps, so they never replace what the user saved in Profile.
    await db.query(
      `INSERT INTO users (user_id, display_name, photo_url) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE
         SET display_name = COALESCE(users.display_name, EXCLUDED.display_name),
             photo_url = COALESCE(users.photo_url, EXCLUDED.photo_url)`,
      [user.uid, user.name, user.picture],
    );
    req.user = user;
    next();
  };
}

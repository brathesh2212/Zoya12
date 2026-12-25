import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { isZoyaSessionToken, verifySessionToken } from '../../server/auth.ts';

export interface VerifiedUser {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
  email_verified?: boolean;
  authSource: 'session' | 'firebase';
}

export interface AuthRequest extends Request {
  user?: VerifiedUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is empty.' });
    return;
  }

  try {
    if (isZoyaSessionToken(token)) {
      const session = await verifySessionToken(token);
      if (!session) {
        res.status(401).json({ error: 'Session expired. Please sign in again.' });
        return;
      }
      req.user = {
        uid: session.uid,
        email: session.email,
        name: session.displayName,
        picture: session.avatarUrl ?? undefined,
        email_verified: false,
        authSource: 'session',
      };
      next();
      return;
    }

    const decoded = await adminAuth.verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
      picture: typeof decoded.picture === 'string' ? decoded.picture : undefined,
      email_verified: Boolean(decoded.email_verified),
      authSource: 'firebase',
    };
    next();
  } catch (error) {
    console.error('Error verifying auth token:', error);
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
};

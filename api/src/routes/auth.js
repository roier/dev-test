import crypto from 'node:crypto';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { AUTH_COOKIE_NAME } from '../middleware/auth.js';
import { sanitizeUser } from '../utils/sanitize.js';

const SESSION_EXPIRES_IN = '12h';
const REMEMBER_EXPIRES_IN = '30d';
const REMEMBER_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function timingSafeCompare(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

export function createAuthRouter({ db, jwtSecret }) {
  const router = Router();

  router.post('/login', (req, res) => {
    const { email, password, rememberMe = false } = req.body ?? {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      email.trim().length === 0 ||
      password.length === 0
    ) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = db.data.users.find(
      (u) => typeof u.email === 'string' && u.email.toLowerCase() === normalizedEmail
    );

    const passwordMatches = user
      ? timingSafeCompare(password, user.password)
      : timingSafeCompare(password, 'dummy-password-placeholder');

    if (!user || !passwordMatches) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is inactive' });
    }

    const persistSession = Boolean(rememberMe);
    const token = jwt.sign(
      { sub: user._id, email: user.email },
      jwtSecret,
      { expiresIn: persistSession ? REMEMBER_EXPIRES_IN : SESSION_EXPIRES_IN }
    );

    const cookieOpts = getCookieOptions();
    if (persistSession) {
      cookieOpts.maxAge = REMEMBER_MAX_AGE_MS;
    }

    res.cookie(AUTH_COOKIE_NAME, token, cookieOpts);

    return res.status(200).json({ user: sanitizeUser(user) });
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions());
    return res.status(200).json({ ok: true });
  });

  return router;
}

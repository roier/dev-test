import jwt from 'jsonwebtoken';

export const AUTH_COOKIE_NAME = 'sp_token';

/**
 * Express middleware that verifies the JWT from HttpOnly cookie `sp_token`
 * or fallback `Authorization: Bearer <token>` header.
 */
export function createAuthMiddleware({ db, jwtSecret }) {
  return function requireAuth(req, res, next) {
    let token = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token) {
      const authHeader = req.get('authorization');
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
      }
    }

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    let payload;
    try {
      payload = jwt.verify(token, jwtSecret);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    const user = db.data.users.find((u) => u._id === payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is inactive' });
    }

    req.user = user;
    return next();
  };
}

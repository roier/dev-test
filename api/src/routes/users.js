import { Router } from 'express';
import { sanitizeUser, validateProfileUpdate } from '../utils/sanitize.js';

export function createUsersRouter({ db, authMiddleware }) {
  const router = Router();

  router.use(authMiddleware);

  router.get('/me', (req, res) => {
    return res.status(200).json({ user: sanitizeUser(req.user) });
  });

  router.get('/me/balance', (req, res) => {
    return res.status(200).json({
      balance: req.user.balance,
      userId: req.user._id,
    });
  });

  router.patch('/me', async (req, res, next) => {
    try {
      const { updates, errors } = validateProfileUpdate(req.body);
      if (errors.length > 0) {
        return res.status(400).json({ error: errors[0], errors });
      }

      if (updates.email) {
        const normalizedNewEmail = updates.email.toLowerCase();
        const duplicate = db.data.users.find(
          (u) =>
            u._id !== req.user._id &&
            typeof u.email === 'string' &&
            u.email.toLowerCase() === normalizedNewEmail
        );

        if (duplicate) {
          return res.status(409).json({ error: 'Email address is already in use' });
        }
      }

      if (updates.name) {
        req.user.name = {
          ...(req.user.name ?? {}),
          ...updates.name,
        };
      }

      const scalarFields = ['age', 'eyeColor', 'company', 'email', 'phone', 'address', 'picture'];
      for (const field of scalarFields) {
        if (field in updates) {
          req.user[field] = updates[field];
        }
      }

      await db.write();

      return res.status(200).json({ user: sanitizeUser(req.user) });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

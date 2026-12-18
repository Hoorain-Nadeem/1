import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { login, logout, me, register } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = Router();
// Slows down password guessing and mass sign-ups from one IP.
const tooMany = { message: 'Too many attempts. Try again in a few minutes.' };
// Limits are counted per IP + email, so one person guessing passwords cannot lock everybody else out
// (behind a proxy many users can share one IP address).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany,
  keyGenerator: (req) => `${req.ip}|${String(req.body?.email || '').toLowerCase().slice(0, 100)}`,
});
const registerLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false, message: tooMany });

router.post('/register', registerLimiter, register);
router.post('/login', loginLimiter, login);
router.post('/logout', logout);
router.get('/me', protect, me);

export default router;

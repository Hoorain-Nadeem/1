import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { trackBooking } from '../controllers/publicController.js';

const router = Router();
const limiter = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });
router.get('/track/:trackingNumber', limiter, trackBooking);

export default router;

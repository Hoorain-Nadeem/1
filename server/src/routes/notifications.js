import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { listNotifications, markAllRead, markRead, unreadCount } from '../controllers/notificationController.js';

const router = Router();
router.use(protect);
router.get('/', listNotifications);
router.get('/unread-count', unreadCount);
router.patch('/read-all', markAllRead);
router.patch('/:id/read', markRead);

export default router;

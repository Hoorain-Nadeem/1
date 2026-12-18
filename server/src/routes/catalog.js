import { Router } from 'express';
import { areas, listProviders, listServices } from '../controllers/catalogController.js';
import { protect } from '../middleware/auth.js';

const router = Router();
router.get('/services', listServices);
router.get('/areas', protect, areas);
router.get('/providers', protect, listProviders);

export default router;

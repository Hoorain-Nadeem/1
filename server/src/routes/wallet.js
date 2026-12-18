import { Router } from 'express';
import { authorize, protect } from '../middleware/auth.js';
import { getWallet, topUp } from '../controllers/walletController.js';

const router = Router();
router.use(protect, authorize('Customer'));
router.get('/', getWallet);
router.post('/topup', topUp);

export default router;

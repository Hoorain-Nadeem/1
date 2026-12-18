import { Router } from 'express';
import { authorize, protect } from '../middleware/auth.js';
import { exportBookingsCsv, listBookings, stats } from '../controllers/adminController.js';
import { adminListProviders, rejectProvider, verifyProvider } from '../controllers/providerController.js';

const router = Router();
router.use(protect, authorize('Admin')); // every admin route is admin-only

router.get('/stats', stats);
router.get('/bookings', listBookings);
router.get('/export/bookings.csv', exportBookingsCsv);
router.get('/providers', adminListProviders);
router.patch('/providers/:id/verify', verifyProvider);
router.patch('/providers/:id/reject', rejectProvider);

export default router;

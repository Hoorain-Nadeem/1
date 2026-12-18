import { Router } from 'express';
import { authorize, protect } from '../middleware/auth.js';
import { loadBooking } from '../middleware/ownership.js';
import {
  createBooking,
  createReview,
  getBooking,
  getHistory,
  getReceipt,
  listBookings,
  payBooking,
  updateStatus,
} from '../controllers/bookingController.js';

const router = Router();
router.use(protect);

router.post('/', authorize('Customer'), createBooking);
router.get('/', listBookings); // scoped by role inside the controller

// Everything below loads the booking and checks ownership first.
router.get('/:id', loadBooking, getBooking);
router.get('/:id/history', loadBooking, getHistory);
router.patch('/:id/status', loadBooking, updateStatus); // role + transition rules in changeStatus()
router.post('/:id/pay', authorize('Customer'), loadBooking, payBooking);
router.get('/:id/receipt', loadBooking, getReceipt);
router.post('/:id/review', authorize('Customer'), loadBooking, createReview);

export default router;

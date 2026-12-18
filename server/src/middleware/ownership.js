import { Booking } from '../models/Booking.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireObjectId } from '../utils/validate.js';

// Single source of truth for "may this user see this booking?".
// Used by the REST middleware below and by the Socket.IO room join.
export function canAccessBooking(user, booking) {
  if (user.role === 'Admin') return true;
  if (user.role === 'Customer') return String(booking.customer) === String(user._id);
  if (user.role === 'Provider') return String(booking.providerUser) === String(user._id);
  return false;
}

// Loads :id and refuses anyone who is not the booking's customer, its provider, or an admin.
export const loadBooking = asyncHandler(async (req, _res, next) => {
  requireObjectId(req.params.id, 'booking id');
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!canAccessBooking(req.user, booking)) throw new ApiError(403, 'This booking does not belong to you');
  req.booking = booking;
  next();
});

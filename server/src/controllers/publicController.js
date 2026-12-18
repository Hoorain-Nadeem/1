import { Booking } from '../models/Booking.js';
import { BookingStatusEvent } from '../models/BookingStatusEvent.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Public tracking page (opened by the QR code on a receipt). No login, so it exposes
// the minimum: no names, no address, no phone, no price, no ids.
export const trackBooking = asyncHandler(async (req, res) => {
  const tn = String(req.params.trackingNumber || '').toUpperCase();
  if (!/^SH-\d{4}-\d{4,}$/.test(tn)) throw new ApiError(404, 'Tracking number not found');
  const booking = await Booking.findOne({ trackingNumber: tn });
  if (!booking) throw new ApiError(404, 'Tracking number not found');
  const events = await BookingStatusEvent.find({ booking: booking._id }).sort({ at: 1, _id: 1 });
  res.json({
    trackingNumber: booking.trackingNumber,
    status: booking.status,
    serviceName: booking.serviceName,
    area: booking.area,
    scheduledFor: booking.scheduledFor,
    timeline: events.map((e) => ({ status: e.to, at: e.at })),
  });
});

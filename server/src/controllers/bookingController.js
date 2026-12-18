import { Booking } from '../models/Booking.js';
import { BookingStatusEvent } from '../models/BookingStatusEvent.js';
import { Provider } from '../models/Provider.js';
import { Payment } from '../models/Payment.js';
import { Review } from '../models/Review.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireObjectId, requireString } from '../utils/validate.js';
import { STATUSES } from '../utils/bookingFlow.js';
import { nextTrackingNumber } from '../services/tracking.js';
import { changeStatus, serializeBooking } from '../services/bookingService.js';
import { payForBooking } from '../services/paymentService.js';
import { notify } from '../services/notify.js';
import { emitToAdmins, emitToUser } from '../services/socket.js';

export const createBooking = asyncHandler(async (req, res) => {
  const providerId = requireObjectId(req.body.providerId, 'Provider');
  const area = requireString(req.body.area, 'Area', { min: 2, max: 60 });
  const address = requireString(req.body.address, 'Address', { min: 5, max: 300 });
  const notes = typeof req.body.notes === 'string' ? req.body.notes.trim().slice(0, 500) : '';

  const scheduledFor = new Date(req.body.scheduledFor);
  if (Number.isNaN(scheduledFor.getTime())) throw new ApiError(400, 'Choose a valid date and time');
  if (scheduledFor.getTime() < Date.now() + 30 * 60 * 1000) {
    throw new ApiError(400, 'Choose a time at least 30 minutes from now');
  }

  const provider = await Provider.findOne({ _id: providerId, status: 'verified' }).populate('service').populate('user', 'name');
  if (!provider) throw new ApiError(404, 'That provider is not available');
  if (!provider.areasServed.some((a) => a.toLowerCase() === area.toLowerCase())) {
    throw new ApiError(400, `${provider.user.name} does not serve ${area}`);
  }

  const booking = await Booking.create({
    trackingNumber: await nextTrackingNumber(),
    customer: req.user._id,
    provider: provider._id,
    providerUser: provider.user._id,
    service: provider.service._id,
    customerName: req.user.name,
    customerPhone: req.user.phone,
    providerName: provider.user.name,
    serviceName: provider.service.name,
    category: provider.service.category,
    area,
    address,
    notes,
    scheduledFor,
    price: provider.service.minPrice, // estimate; the provider confirms the final quote when accepting
  });

  const event = await BookingStatusEvent.create({
    booking: booking._id,
    from: null,
    to: 'Requested',
    actor: req.user._id,
    actorName: req.user.name,
    actorRole: 'Customer',
    note: 'Booking created',
  });

  // New-job alert for the provider: stored notification + live socket event.
  emitToUser(provider.user._id, 'job:new', {
    bookingId: String(booking._id),
    trackingNumber: booking.trackingNumber,
    serviceName: booking.serviceName,
    area: booking.area,
    scheduledFor: booking.scheduledFor,
  });
  await notify(provider.user._id, {
    type: 'job:new',
    title: 'New job request',
    message: `${booking.serviceName} in ${booking.area} (${booking.trackingNumber}).`,
    booking: booking._id,
  });
  emitToAdmins('booking:new', { bookingId: String(booking._id), trackingNumber: booking.trackingNumber });

  res.status(201).json({ booking: serializeBooking(booking, req.user), event });
});

export const listBookings = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === 'Customer') filter.customer = req.user._id;
  else if (req.user.role === 'Provider') filter.providerUser = req.user._id;
  if (typeof req.query.status === 'string' && STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const bookings = await Booking.find(filter).sort({ createdAt: -1 }).limit(100);
  res.json({ bookings: bookings.map((b) => serializeBooking(b, req.user)) });
});

export const getBooking = asyncHandler(async (req, res) => {
  const history = await BookingStatusEvent.find({ booking: req.booking._id }).sort({ at: 1, _id: 1 });
  res.json({ booking: serializeBooking(req.booking, req.user), history });
});

export const getHistory = asyncHandler(async (req, res) => {
  const history = await BookingStatusEvent.find({ booking: req.booking._id }).sort({ at: 1, _id: 1 });
  res.json({ history });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const to = req.body.status;
  if (!STATUSES.includes(to)) throw new ApiError(400, `Status must be one of: ${STATUSES.join(', ')}`);
  const note = typeof req.body.note === 'string' ? req.body.note.trim() : undefined;
  const booking = await changeStatus({ booking: req.booking, to, actor: req.user, note, price: req.body.price });
  const history = await BookingStatusEvent.find({ booking: booking._id }).sort({ at: 1, _id: 1 });
  res.json({ booking: serializeBooking(booking, req.user), history });
});

export const payBooking = asyncHandler(async (req, res) => {
  const key = req.get('Idempotency-Key');
  if (!key || !/^[A-Za-z0-9_\-]{8,100}$/.test(key)) {
    throw new ApiError(400, 'Send an Idempotency-Key header (8 to 100 letters, numbers, - or _)');
  }
  const result = await payForBooking({ booking: req.booking, user: req.user, idempotencyKey: key });
  const booking = await Booking.findById(req.booking._id);
  res.status(result.replayed ? 200 : 201).json({
    payment: result.payment,
    booking: serializeBooking(booking, req.user),
    replayed: result.replayed, // true = we returned the earlier result, nothing was charged again
  });
});

export const getReceipt = asyncHandler(async (req, res) => {
  const payment = await Payment.findOne({ booking: req.booking._id, status: { $in: ['paid', 'refunded'] } });
  if (!payment) throw new ApiError(404, 'No receipt yet. This booking has not been paid.');
  res.json({
    receipt: {
      trackingNumber: req.booking.trackingNumber,
      issuedAt: payment.paidAt,
      customerName: req.booking.customerName,
      providerName: req.booking.providerName,
      serviceName: req.booking.serviceName,
      category: req.booking.category,
      area: req.booking.area,
      scheduledFor: req.booking.scheduledFor,
      amount: payment.amount,
      method: payment.method,
      paymentId: payment._id,
      paymentStatus: payment.status,
      bookingStatus: req.booking.status,
    },
  });
});

export const createReview = asyncHandler(async (req, res) => {
  if (req.user.role !== 'Customer') throw new ApiError(403, 'Only the customer can review');
  const booking = req.booking;
  if (booking.status !== 'Completed') throw new ApiError(409, 'You can review after the job is completed');
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new ApiError(400, 'Rating must be 1 to 5');
  const comment = typeof req.body.comment === 'string' ? req.body.comment.trim().slice(0, 500) : '';

  // Unique index on Review.booking prevents a second review for the same booking.
  let review;
  try {
    review = await Review.create({
      booking: booking._id,
      customer: req.user._id,
      customerName: req.user.name,
      provider: booking.provider,
      rating,
      comment,
    });
  } catch (err) {
    if (err.code === 11000) throw new ApiError(409, 'You already reviewed this booking');
    throw err;
  }
  await Booking.updateOne({ _id: booking._id }, { $set: { reviewed: true } });

  // Rating aggregation: recompute the provider's average and count from all reviews.
  const [agg] = await Review.aggregate([
    { $match: { provider: booking.provider } },
    { $group: { _id: '$provider', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Provider.updateOne(
    { _id: booking.provider },
    { $set: { ratingAvg: Math.round(agg.avg * 100) / 100, ratingCount: agg.count } }
  );
  await notify(booking.providerUser, {
    type: 'review:new',
    title: 'New review',
    message: `${booking.trackingNumber}: ${rating} out of 5.`,
    booking: booking._id,
  });
  res.status(201).json({ review });
});

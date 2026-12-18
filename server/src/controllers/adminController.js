import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { Provider } from '../models/Provider.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/validate.js';
import { STATUSES } from '../utils/bookingFlow.js';
import { toCsv } from '../utils/csv.js';

function dateRange(query, field = 'createdAt') {
  const range = {};
  const from = query.from ? new Date(query.from) : null;
  const to = query.to ? new Date(query.to) : null;
  if (from && !Number.isNaN(from.getTime())) range.$gte = from;
  if (to && !Number.isNaN(to.getTime())) {
    to.setHours(23, 59, 59, 999); // include the whole end day
    range.$lte = to;
  }
  return Object.keys(range).length ? { [field]: range } : {};
}

function bookingFilter(query) {
  const filter = { ...dateRange(query) };
  if (STATUSES.includes(query.status)) filter.status = query.status;
  if (typeof query.category === 'string' && query.category) filter.category = query.category;
  if (typeof query.area === 'string' && query.area) filter.area = query.area;
  if (typeof query.q === 'string' && query.q.trim()) {
    const rx = new RegExp(escapeRegex(query.q.trim().slice(0, 60)), 'i');
    filter.$or = [{ trackingNumber: rx }, { customerName: rx }, { providerName: rx }, { serviceName: rx }];
  }
  return filter;
}

export const stats = asyncHandler(async (req, res) => {
  const bookingMatch = dateRange(req.query);
  const paidMatch = { status: 'paid', ...dateRange(req.query, 'paidAt') };

  const [byStatus, byCategory, byArea, revenue, revenueByDay, users, providers] = await Promise.all([
    Booking.aggregate([{ $match: bookingMatch }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Booking.aggregate([
      { $match: bookingMatch },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Booking.aggregate([
      { $match: bookingMatch },
      { $group: { _id: '$area', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    Payment.aggregate([{ $match: paidMatch }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    Payment.aggregate([
      { $match: paidMatch },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$paidAt' } }, total: { $sum: '$amount' } } },
      { $sort: { _id: 1 } },
      { $limit: 60 },
    ]),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Provider.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const statusMap = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of byStatus) statusMap[row._id] = row.count;
  const gross = revenue[0]?.total ?? 0;

  res.json({
    totalBookings: Object.values(statusMap).reduce((a, b) => a + b, 0),
    byStatus: statusMap,
    byCategory: byCategory.map((r) => ({ category: r._id, count: r.count })),
    byArea: byArea.map((r) => ({ area: r._id, count: r.count })),
    revenue: {
      simulated: true,
      gross, // money paid by customers (refunds excluded)
      commissionRate: env.commissionRate,
      platformFee: Math.round(gross * env.commissionRate),
      paidBookings: revenue[0]?.count ?? 0,
      byDay: revenueByDay.map((r) => ({ date: r._id, total: r.total })),
    },
    users: Object.fromEntries(users.map((r) => [r._id, r.count])),
    providers: Object.fromEntries(providers.map((r) => [r._id, r.count])),
  });
});

export const listBookings = asyncHandler(async (req, res) => {
  const filter = bookingFilter(req.query);
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const [bookings, total] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Booking.countDocuments(filter),
  ]);
  res.json({ bookings, total, page, pages: Math.ceil(total / limit) });
});

export const exportBookingsCsv = asyncHandler(async (req, res) => {
  const bookings = await Booking.find(bookingFilter(req.query)).sort({ createdAt: -1 }).limit(5000);
  const csv = toCsv(bookings, [
    { label: 'Tracking number', value: (b) => b.trackingNumber },
    { label: 'Created', value: (b) => b.createdAt },
    { label: 'Scheduled for', value: (b) => b.scheduledFor },
    { label: 'Customer', value: (b) => b.customerName },
    { label: 'Provider', value: (b) => b.providerName },
    { label: 'Service', value: (b) => b.serviceName },
    { label: 'Category', value: (b) => b.category },
    { label: 'Area', value: (b) => b.area },
    { label: 'Status', value: (b) => b.status },
    { label: 'Payment', value: (b) => b.paymentStatus },
    { label: 'Price (PKR)', value: (b) => b.price },
  ]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="sahulat-bookings.csv"');
  res.send(csv);
});

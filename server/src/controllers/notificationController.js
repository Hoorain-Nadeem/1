import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireObjectId } from '../utils/validate.js';
import { emitToUser } from '../services/socket.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.unread === 'true') filter.read = false;
  const [notifications, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  res.json({ notifications, unread });
});

export const unreadCount = asyncHandler(async (req, res) => {
  res.json({ unread: await Notification.countDocuments({ user: req.user._id, read: false }) });
});

export const markRead = asyncHandler(async (req, res) => {
  requireObjectId(req.params.id, 'notification id');
  // Filtering by user means you can only mark your own notifications.
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { $set: { read: true } }, { new: true });
  if (!n) throw new ApiError(404, 'Notification not found');
  const unread = await Notification.countDocuments({ user: req.user._id, read: false });
  emitToUser(req.user._id, 'notification:unread', { count: unread });
  res.json({ notification: n, unread });
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
  emitToUser(req.user._id, 'notification:unread', { count: 0 });
  res.json({ unread: 0 });
});

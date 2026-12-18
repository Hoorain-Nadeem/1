import { Notification } from '../models/Notification.js';
import { emitToUser } from './socket.js';

// Stores the notification in MongoDB first, then pushes it live.
// If the user is offline they still find it (and the unread count) on next login.
export async function notify(userId, { type, title, message, booking }) {
  const doc = await Notification.create({ user: userId, type, title, message, booking });
  const unread = await Notification.countDocuments({ user: userId, read: false });
  emitToUser(userId, 'notification:new', doc);
  emitToUser(userId, 'notification:unread', { count: unread });
  return doc;
}

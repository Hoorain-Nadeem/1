import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { userFromCookieHeader } from './session.js';
import { Booking } from '../models/Booking.js';
import { canAccessBooking } from '../middleware/ownership.js';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.clientOrigins, credentials: true },
  });

  // Handshake auth: the browser sends the same httpOnly session cookie it uses for REST calls.
  // No valid session = no connection.
  io.use(async (socket, next) => {
    try {
      const found = await userFromCookieHeader(socket.handshake.headers.cookie);
      if (!found) return next(new Error('unauthorized'));
      socket.data.user = { _id: String(found.user._id), role: found.user.role };
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { _id, role } = socket.data.user;
    socket.join(`user:${_id}`); // personal room: notifications, new-job alerts
    if (role === 'Admin') socket.join('admins');

    // A client may only join the room of a booking it is allowed to see.
    socket.on('booking:watch', async (bookingId, ack) => {
      try {
        if (typeof bookingId !== 'string' || !/^[a-f0-9]{24}$/i.test(bookingId)) return ack?.({ ok: false });
        const booking = await Booking.findById(bookingId);
        if (!booking || !canAccessBooking(socket.data.user, booking)) return ack?.({ ok: false });
        socket.join(`booking:${bookingId}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false });
      }
    });
    socket.on('booking:unwatch', (bookingId) => {
      if (typeof bookingId === 'string') socket.leave(`booking:${bookingId}`);
    });
  });

  return io;
}

export const emitToUser = (userId, event, payload) => io?.to(`user:${userId}`).emit(event, payload);
export const emitToBooking = (bookingId, event, payload) => io?.to(`booking:${bookingId}`).emit(event, payload);
export const emitToAdmins = (event, payload) => io?.to('admins').emit(event, payload);

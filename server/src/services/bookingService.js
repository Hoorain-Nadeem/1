import { Booking } from '../models/Booking.js';
import { BookingStatusEvent } from '../models/BookingStatusEvent.js';
import { Service } from '../models/Service.js';
import { Payment } from '../models/Payment.js';
import { Wallet } from '../models/Wallet.js';
import { WalletTxn } from '../models/WalletTxn.js';
import { ApiError } from '../utils/ApiError.js';
import { canTransition } from '../utils/bookingFlow.js';
import { notify } from './notify.js';
import { emitToBooking, emitToAdmins, emitToUser } from './socket.js';

// What a given viewer may see. A provider sees the exact address and phone only
// after accepting the job; before that they see the area, price and notes.
export function serializeBooking(booking, user) {
  const obj = booking.toObject ? booking.toObject() : { ...booking };
  if (user.role === 'Provider' && obj.status === 'Requested') {
    delete obj.address;
    delete obj.customerPhone;
  }
  return obj;
}

async function refundIfPaid(booking) {
  // Flip paid -> refunded atomically; only one caller can win, so a refund is never issued twice.
  const payment = await Payment.findOneAndUpdate(
    { booking: booking._id, status: 'paid' },
    { $set: { status: 'refunded', refundedAt: new Date() } }
  );
  if (!payment) return;
  const wallet = await Wallet.findOneAndUpdate(
    { user: booking.customer },
    { $inc: { balance: payment.amount } },
    { new: true, upsert: true }
  );
  await WalletTxn.create({
    user: booking.customer,
    type: 'refund',
    amount: payment.amount,
    balanceAfter: wallet.balance,
    reason: `Refund for ${booking.trackingNumber}`,
    booking: booking._id,
  });
  await Booking.updateOne({ _id: booking._id }, { $set: { paymentStatus: 'refunded' } });
}

export async function changeStatus({ booking, to, actor, note, price }) {
  const from = booking.status;
  if (!canTransition(actor.role, from, to)) {
    throw new ApiError(409, `A ${actor.role.toLowerCase()} cannot move this booking from "${from}" to "${to}"`);
  }

  const set = { status: to };
  if (to === 'Accepted' && price !== undefined && price !== null && price !== '') {
    const service = await Service.findById(booking.service);
    const n = Number(price);
    if (!service || !Number.isInteger(n) || n < service.minPrice || n > service.maxPrice) {
      throw new ApiError(400, `Quote must be a whole number between PKR ${service?.minPrice} and PKR ${service?.maxPrice}`);
    }
    set.price = n;
  }

  // Compare-and-set: the update only applies if the status is still what we read.
  // Two people acting at the same moment cannot both succeed.
  const updated = await Booking.findOneAndUpdate({ _id: booking._id, status: from }, { $set: set }, { new: true });
  if (!updated) throw new ApiError(409, 'This booking was just changed by someone else. Refresh and try again.');

  const event = await BookingStatusEvent.create({
    booking: booking._id,
    from,
    to,
    actor: actor._id,
    actorName: actor.name,
    actorRole: actor.role,
    note: note ? String(note).slice(0, 300) : undefined,
  });

  if (to === 'Cancelled') await refundIfPaid(updated);
  const final = await Booking.findById(booking._id);

  // Real-time: everyone watching this booking, plus both parties' personal rooms and admins.
  const payload = { bookingId: String(final._id), trackingNumber: final.trackingNumber, status: to, event };
  emitToBooking(final._id, 'booking:status', payload);
  emitToUser(final.customer, 'booking:updated', payload);
  emitToUser(final.providerUser, 'booking:updated', payload);
  emitToAdmins('booking:updated', payload);

  // Stored notifications go to the other side of the action.
  const message = `${final.trackingNumber} is now "${to}"${to === 'Cancelled' && final.paymentStatus === 'refunded' ? ' (refunded to your wallet)' : ''}.`;
  const base = { type: 'booking:status', title: `Booking ${to}`, message, booking: final._id };
  if (actor.role === 'Provider') await notify(final.customer, base);
  else if (actor.role === 'Customer') await notify(final.providerUser, base);
  else {
    await notify(final.customer, base);
    await notify(final.providerUser, base);
  }
  return final;
}

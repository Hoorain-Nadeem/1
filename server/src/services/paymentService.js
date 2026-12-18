import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { Wallet } from '../models/Wallet.js';
import { WalletTxn } from '../models/WalletTxn.js';
import { ApiError } from '../utils/ApiError.js';
import { PAYABLE_STATUSES } from '../utils/bookingFlow.js';
import { notify } from './notify.js';
import { emitToBooking, emitToUser } from './socket.js';

// Retry of a request we have already seen: return the stored outcome instead of charging again.
function replay(payment, bookingId) {
  if (String(payment.booking) !== String(bookingId)) {
    throw new ApiError(422, 'This Idempotency-Key was already used for a different booking');
  }
  if (payment.status === 'pending') {
    throw new ApiError(409, 'This payment is still being processed. Retry in a moment with the same key.');
  }
  if (payment.status === 'failed') {
    throw new ApiError(402, payment.failureReason || 'Payment failed');
  }
  return { payment, replayed: true };
}

export async function payForBooking({ booking, user, idempotencyKey }) {
  // 1. Have we handled this exact request before? (network retry, double click)
  const existing = await Payment.findOne({ customer: user._id, idempotencyKey });
  if (existing) return replay(existing, booking._id);

  if (booking.paymentStatus === 'paid') throw new ApiError(409, 'This booking is already paid');
  if (!PAYABLE_STATUSES.includes(booking.status)) {
    throw new ApiError(409, 'You can pay once the provider has accepted the booking');
  }

  // 2. Record the intent first. Two unique indexes protect us:
  //    (customer, idempotencyKey) -> same retry cannot create a second payment
  //    bookingLock                -> a booking cannot have two live payments
  let payment;
  try {
    payment = await Payment.create({
      booking: booking._id,
      customer: user._id,
      amount: booking.price,
      idempotencyKey,
      status: 'pending',
      bookingLock: String(booking._id),
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    const dup = await Payment.findOne({ customer: user._id, idempotencyKey });
    if (dup) return replay(dup, booking._id);
    throw new ApiError(409, 'A payment for this booking is already in progress or completed');
  }

  // 3. Debit atomically. The balance filter makes overdraft impossible even under concurrency.
  const wallet = await Wallet.findOneAndUpdate(
    { user: user._id, balance: { $gte: booking.price } },
    { $inc: { balance: -booking.price } },
    { new: true }
  );
  if (!wallet) {
    await Payment.updateOne(
      { _id: payment._id },
      { $set: { status: 'failed', failureReason: 'Insufficient wallet balance' }, $unset: { bookingLock: 1 } }
    );
    throw new ApiError(402, 'Insufficient wallet balance. Add money to your wallet and try again.');
  }

  await WalletTxn.create({
    user: user._id,
    type: 'debit',
    amount: booking.price,
    balanceAfter: wallet.balance,
    reason: `Payment for ${booking.trackingNumber}`,
    booking: booking._id,
  });

  // 4. Mark paid.
  const paidAt = new Date();
  payment = await Payment.findByIdAndUpdate(payment._id, { $set: { status: 'paid', paidAt } }, { new: true });
  await Booking.updateOne({ _id: booking._id }, { $set: { paymentStatus: 'paid', paidAt } });

  const payload = { bookingId: String(booking._id), trackingNumber: booking.trackingNumber, paymentStatus: 'paid' };
  emitToBooking(booking._id, 'booking:paid', payload);
  emitToUser(booking.providerUser, 'booking:updated', payload);
  await notify(booking.providerUser, {
    type: 'payment:received',
    title: 'Payment received',
    message: `${booking.trackingNumber} has been paid (PKR ${booking.price.toLocaleString('en-PK')}).`,
    booking: booking._id,
  });
  return { payment, replayed: false, balance: wallet.balance };
}

export async function topUpWallet({ user, amount, idempotencyKey }) {
  if (idempotencyKey) {
    const seen = await WalletTxn.findOne({ user: user._id, idempotencyKey });
    if (seen) return { txn: seen, replayed: true };
  }
  const wallet = await Wallet.findOneAndUpdate(
    { user: user._id },
    { $inc: { balance: amount } },
    { new: true, upsert: true }
  );
  try {
    const txn = await WalletTxn.create({
      user: user._id,
      type: 'topup',
      amount,
      balanceAfter: wallet.balance,
      reason: 'Wallet top-up (simulated)',
      idempotencyKey,
    });
    return { txn, replayed: false };
  } catch (err) {
    // A concurrent duplicate request slipped past the check above: undo this credit.
    if (err.code === 11000) {
      await Wallet.updateOne({ user: user._id }, { $inc: { balance: -amount } });
      const seen = await WalletTxn.findOne({ user: user._id, idempotencyKey });
      return { txn: seen, replayed: true };
    }
    throw err;
  }
}

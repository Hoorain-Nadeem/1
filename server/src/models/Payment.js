import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, default: 'Sahulat Wallet' },
    status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
    failureReason: String,
    idempotencyKey: { type: String, required: true },
    // Set while a payment is pending or paid, removed when it fails.
    // The unique sparse index below means a booking can have only ONE live payment,
    // even if someone retries with a different idempotency key.
    bookingLock: { type: String },
    paidAt: Date,
    refundedAt: Date,
  },
  { timestamps: true }
);
// Same customer + same key = same payment (this is what makes retries safe).
paymentSchema.index({ customer: 1, idempotencyKey: 1 }, { unique: true });
paymentSchema.index({ bookingLock: 1 }, { unique: true, sparse: true });

export const Payment = mongoose.model('Payment', paymentSchema);

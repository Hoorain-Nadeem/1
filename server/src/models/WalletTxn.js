import mongoose from 'mongoose';

const txnSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['topup', 'debit', 'refund'], required: true },
    amount: { type: Number, required: true, min: 1 },
    balanceAfter: { type: Number, required: true },
    reason: String,
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    // Only used for top-ups, so a retried top-up request is not applied twice.
    idempotencyKey: { type: String },
  },
  { timestamps: true }
);
txnSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });

export const WalletTxn = mongoose.model('WalletTxn', txnSchema);

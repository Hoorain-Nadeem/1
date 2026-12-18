import mongoose from 'mongoose';
import { STATUSES } from '../utils/bookingFlow.js';

const bookingSchema = new mongoose.Schema(
  {
    trackingNumber: { type: String, required: true, unique: true }, // SH-2026-0001
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
    providerUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },

    // Snapshots so history stays readable even if names or prices change later.
    customerName: String,
    customerPhone: String,
    providerName: String,
    serviceName: String,
    category: { type: String, index: true },

    area: { type: String, required: true, index: true },
    address: { type: String, required: true, maxlength: 300 },
    notes: { type: String, maxlength: 500 },
    scheduledFor: { type: Date, required: true },

    price: { type: Number, required: true, min: 0 }, // PKR, final once provider accepts
    status: { type: String, enum: STATUSES, default: 'Requested', index: true },
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded'], default: 'unpaid' },
    paidAt: Date,
    reviewed: { type: Boolean, default: false },
  },
  { timestamps: true }
);
bookingSchema.index({ createdAt: -1 });

export const Booking = mongoose.model('Booking', bookingSchema);

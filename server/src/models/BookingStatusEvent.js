import mongoose from 'mongoose';
import { STATUSES } from '../utils/bookingFlow.js';

// Append-only status history. Every status change creates one row here.
// Mongoose-level guards below reject any update or delete made through the model.
// (For a production system also remove update/delete privileges for the app's DB user.)
const eventSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    from: { type: String, enum: [...STATUSES, null], default: null },
    to: { type: String, enum: STATUSES, required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: String,
    actorRole: { type: String, enum: ['Customer', 'Provider', 'Admin'], required: true },
    note: { type: String, maxlength: 300 },
    at: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false }
);

const refuse = function (next) {
  next(new Error('Booking status history is append-only and cannot be changed'));
};

[
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'findOneAndReplace',
  'replaceOne',
  'findOneAndDelete',
  'deleteMany',
].forEach((op) => eventSchema.pre(op, refuse));
eventSchema.pre('deleteOne', { document: false, query: true }, refuse);
eventSchema.pre('deleteOne', { document: true, query: false }, refuse);
eventSchema.pre('save', function (next) {
  if (!this.isNew) return next(new Error('Booking status history is append-only and cannot be changed'));
  next();
});

export const BookingStatusEvent = mongoose.model('BookingStatusEvent', eventSchema);

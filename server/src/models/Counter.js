import mongoose from 'mongoose';

// One document per counter name. $inc on it is atomic, so two simultaneous
// bookings can never receive the same tracking number.
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

export const Counter = mongoose.model('Counter', counterSchema);

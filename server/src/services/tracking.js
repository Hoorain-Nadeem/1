import { Counter } from '../models/Counter.js';

// SH-2026-0001, SH-2026-0002, ... The sequence restarts each year.
// findOneAndUpdate with $inc + upsert is atomic in MongoDB, so concurrent requests get different numbers.
export async function nextTrackingNumber(date = new Date()) {
  const year = date.getFullYear();
  const counter = await Counter.findOneAndUpdate(
    { _id: `booking-${year}` },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `SH-${year}-${String(counter.seq).padStart(4, '0')}`;
}

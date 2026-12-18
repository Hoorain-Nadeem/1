import mongoose from 'mongoose';

// One row per signed-in browser. The browser holds a random id in a cookie;
// we store only its SHA-256 hash, so a leaked database cannot be used to sign in.
const sessionSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userAgent: { type: String, maxlength: 200 },
    // MongoDB deletes the row automatically once this time has passed (TTL index below).
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session = mongoose.model('Session', sessionSchema);

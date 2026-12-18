import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema({
  kind: { type: String, enum: ['cnic', 'certificate', 'photo', 'other'], default: 'other' },
  originalName: String,
  mimeType: String,
  size: Number,
  storage: { type: String, enum: ['local', 'cloudinary'], required: true },
  path: String, // local filename (server-generated, never user-supplied)
  publicId: String, // cloudinary
  resourceType: String,
  format: String,
  uploadedAt: { type: Date, default: Date.now },
});

const providerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    areasServed: [{ type: String, trim: true }],
    yearsExperience: { type: Number, min: 0, max: 60, default: 0 },
    bio: { type: String, maxlength: 500 },
    documents: [documentSchema],
    status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending', index: true },
    rejectionReason: String,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: Date,
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
providerSchema.index({ service: 1, status: 1 });

export const Provider = mongoose.model('Provider', providerSchema);

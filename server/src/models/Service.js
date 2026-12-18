import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true }, // e.g. S001 from the Data Pack
    category: { type: String, required: true, index: true },
    name: { type: String, required: true },
    minPrice: { type: Number, required: true, min: 0 },
    maxPrice: { type: Number, required: true, min: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Service = mongoose.model('Service', serviceSchema);

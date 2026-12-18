import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  // Fail within 8 seconds (instead of hanging) when the database is unreachable,
  // e.g. when MongoDB Atlas does not allow the host's IP address.
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000 });
  console.log('MongoDB connected');
}

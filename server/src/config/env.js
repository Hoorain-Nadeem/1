import dotenv from 'dotenv';
dotenv.config();

const onVercel = Boolean(process.env.VERCEL);

// On a long-running server a missing setting stops the process with a clear message.
// On Vercel a process exit shows up as an unhelpful "FUNCTION_INVOCATION_FAILED", so we collect
// the problems instead and the function answers with a readable JSON error (see api/index.js).
const problems = [];
if (!process.env.MONGODB_URI) problems.push('MONGODB_URI is not set');
if (problems.length && !onVercel) {
  console.error(`${problems.join('; ')}. Copy .env.example to .env first.`);
  process.exit(1);
}

const isProd = process.env.NODE_ENV === 'production' || onVercel;

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  onVercel,
  problems,
  mongoUri: process.env.MONGODB_URI,
  // Browser origins allowed to call this API with cookies (also used for the CSRF origin check).
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  // Login sessions are random ids kept in MongoDB, sent to the browser in an httpOnly cookie.
  sessionDays: Number(process.env.SESSION_DAYS) || 7,
  cookieSecure: isProd, // Secure + SameSite=None in production (needs https), Lax on localhost
  adminInviteCode: process.env.ADMIN_INVITE_CODE || '',
  commissionRate: Number(process.env.COMMISSION_RATE ?? 0.1),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
};

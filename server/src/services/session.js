import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';

export const COOKIE_NAME = 'sahulat_sid';
const TTL_MS = env.sessionDays * 24 * 60 * 60 * 1000;
const MAX_SESSIONS_PER_USER = 10;

export function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const key = part.slice(0, i).trim();
    if (!key) continue;
    let value = part.slice(i + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// httpOnly: JavaScript on the page cannot read the cookie (protects against XSS theft).
// Secure + SameSite=None in production so it also works when the frontend and API are on
// different domains; SameSite=Lax on localhost over plain http.
export const cookieOptions = () => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: env.cookieSecure ? 'none' : 'lax',
  path: '/',
  maxAge: TTL_MS,
});

const tokenFromHeader = (header) => {
  const token = parseCookies(header)[COOKIE_NAME];
  return token && token.length <= 200 ? token : null;
};

// Looks up who the cookie belongs to. Returns { user, session } or null.
export async function userFromCookieHeader(header) {
  const token = tokenFromHeader(header);
  if (!token) return null;
  const session = await Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await User.findById(session.user);
  if (!user || !user.isActive) return null; // disabling an account ends its access at once
  return { user, session };
}

export async function createSession(req, res, user) {
  // A fresh id on every login: any older session cookie in this browser is discarded.
  const old = tokenFromHeader(req.headers.cookie);
  if (old) await Session.deleteOne({ tokenHash: hashToken(old) });

  const token = crypto.randomBytes(32).toString('base64url');
  await Session.create({
    tokenHash: hashToken(token),
    user: user._id,
    userAgent: String(req.get('user-agent') || '').slice(0, 200),
    expiresAt: new Date(Date.now() + TTL_MS),
  });
  res.cookie(COOKIE_NAME, token, cookieOptions());

  // Keep only the newest sessions per user.
  const stale = await Session.find({ user: user._id }).sort({ createdAt: -1 }).skip(MAX_SESSIONS_PER_USER).select('_id');
  if (stale.length) await Session.deleteMany({ _id: { $in: stale.map((s) => s._id) } });
}

export async function destroySession(req, res) {
  const token = tokenFromHeader(req.headers.cookie);
  if (token) await Session.deleteOne({ tokenHash: hashToken(token) });
  const { maxAge, ...clearOptions } = cookieOptions(); // a maxAge would stop Express from expiring the cookie
  res.clearCookie(COOKIE_NAME, clearOptions);
}

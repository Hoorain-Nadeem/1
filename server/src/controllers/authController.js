import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User, ROLES } from '../models/User.js';
import { Wallet } from '../models/Wallet.js';
import { createSession, destroySession } from '../services/session.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isEmail, requireString } from '../utils/validate.js';

const BCRYPT_ROUNDS = 12;

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

function validPassword(pw) {
  return typeof pw === 'string' && pw.length >= 8 && pw.length <= 72 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
}

export const register = asyncHandler(async (req, res) => {
  const name = requireString(req.body.name, 'Name', { min: 2, max: 80 });
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!isEmail(email)) throw new ApiError(400, 'Enter a valid email address');
  if (!validPassword(req.body.password)) {
    throw new ApiError(400, 'Password must be 8 to 72 characters and include a letter and a number');
  }
  const role = req.body.role;
  if (!ROLES.includes(role)) throw new ApiError(400, 'Role must be Customer, Provider or Admin');

  // Admin accounts cannot be self-created: they need the server-side invite code.
  if (role === 'Admin') {
    if (!env.adminInviteCode) throw new ApiError(403, 'Admin sign-up is disabled on this server');
    if (typeof req.body.inviteCode !== 'string' || !safeEqual(req.body.inviteCode, env.adminInviteCode)) {
      throw new ApiError(403, 'Invalid admin invite code');
    }
  }

  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists');

  const phone = typeof req.body.phone === 'string' ? req.body.phone.trim().slice(0, 20) : undefined;
  const area = typeof req.body.area === 'string' ? req.body.area.trim().slice(0, 60) : undefined;
  const passwordHash = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS);
  const user = await User.create({ name, email, phone, area, role, passwordHash });
  if (role === 'Customer') await Wallet.create({ user: user._id, balance: 0 });

  await createSession(req, res, user);
  res.status(201).json({ user });
});

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

export const login = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok || !user.isActive) throw new ApiError(401, 'Incorrect email or password');
  await createSession(req, res, user);
  res.json({ user });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

export const logout = asyncHandler(async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
});

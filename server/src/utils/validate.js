import { ApiError } from './ApiError.js';

export const isEmail = (s) =>
  typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export const isObjectId = (s) => typeof s === 'string' && /^[a-f0-9]{24}$/i.test(s);

export function requireString(value, field, { min = 1, max = 200 } = {}) {
  if (typeof value !== 'string') throw new ApiError(400, `${field} is required`);
  const v = value.trim();
  if (v.length < min || v.length > max) {
    throw new ApiError(400, `${field} must be between ${min} and ${max} characters`);
  }
  return v;
}

export function requireObjectId(value, field) {
  if (!isObjectId(value)) throw new ApiError(400, `${field} is not a valid id`);
  return value;
}

export function requireInt(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ApiError(400, `${field} must be a whole number between ${min} and ${max}`);
  }
  return n;
}

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

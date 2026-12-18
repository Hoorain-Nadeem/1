import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { userFromCookieHeader } from '../services/session.js';

// Reads the session cookie, finds the session in MongoDB and loads the user.
// Because the user is loaded fresh on every request, a disabled account or changed role
// takes effect immediately. Logging out deletes the session, so the cookie stops working at once.
export const protect = asyncHandler(async (req, _res, next) => {
  const found = await userFromCookieHeader(req.headers.cookie);
  if (!found) throw new ApiError(401, 'Please sign in to continue');
  req.user = found.user;
  req.session = found.session;
  next();
});

// Role gate: authorize('Admin'), authorize('Customer', 'Admin'), ...
export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, `Your account (${req.user?.role || 'guest'}) cannot do this`));
    }
    next();
  };

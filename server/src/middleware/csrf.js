import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Cookies are sent automatically by the browser, so a malicious site could try to make
// your browser send a request to this API (CSRF). Two checks stop that for every
// state-changing request:
//  1. A custom header. A web page on another site cannot add it without our CORS permission.
//  2. If the browser sent an Origin header, it must be one of CLIENT_ORIGIN.
export function csrfGuard(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.get('X-Requested-With') !== 'sahulat') {
    return next(new ApiError(403, 'Request blocked: missing X-Requested-With header'));
  }
  const origin = req.get('Origin');
  if (origin && !env.clientOrigins.includes(origin)) {
    return next(new ApiError(403, `Request blocked: origin ${origin} is not in CLIENT_ORIGIN`));
  }
  next();
}

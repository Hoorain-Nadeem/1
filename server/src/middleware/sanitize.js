// Blocks NoSQL operator injection such as {"email": {"$gt": ""}}:
// any key that starts with "$" or contains "." is removed from body, params and query.
function clean(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else {
      clean(obj[key]);
    }
  }
  return obj;
}

export function sanitize(req, _res, next) {
  clean(req.body);
  clean(req.params);
  clean(req.query);
  next();
}

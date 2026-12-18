// Vercel entry point. Every request (see vercel.json) is handled by the Express app.
// The long-running server in src/server.js is still used for local development.
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { connectDB } from '../src/config/db.js';

let app;
let dbPromise;

export default async function handler(req, res) {
  if (env.problems.length) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ message: 'Server is not configured', problems: env.problems }));
  }
  try {
    // Created once and reused while this function instance stays warm.
    dbPromise ||= connectDB();
    await dbPromise;
  } catch (err) {
    dbPromise = null; // try again on the next request
    console.error('Database connection failed:', err.message);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ message: 'Database connection failed. Check MONGODB_URI and the Atlas network access list.' }));
  }
  app ||= createApp();
  return app(req, res);
}

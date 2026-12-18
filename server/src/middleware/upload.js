import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Vercel's disk is read-only except the temp folder, and a request body is capped at about 4.5 MB.
export const UPLOAD_DIR = process.env.VERCEL ? path.join(os.tmpdir(), 'uploads') : path.resolve(__dirname, '../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EXT_BY_MIME = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

// Files are saved under a random name with an extension we choose,
// so a client cannot pick the filename, path or extension.
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => cb(null, crypto.randomUUID() + EXT_BY_MIME[file.mimetype]),
});

export const uploadDocuments = multer({
  storage,
  limits: { fileSize: 1.5 * 1024 * 1024, files: 3 },
  fileFilter: (_req, file, cb) => {
    if (!EXT_BY_MIME[file.mimetype]) {
      return cb(new ApiError(400, 'Only PDF, JPG or PNG files are allowed'));
    }
    cb(null, true);
  },
}).array('documents', 3);

export function removeFiles(files = []) {
  for (const f of files) fs.unlink(f.path, () => {});
}

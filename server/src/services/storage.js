import fs from 'node:fs/promises';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { UPLOAD_DIR } from '../middleware/upload.js';

const { cloudName, apiKey, apiSecret } = env.cloudinary;
export const cloudinaryEnabled = Boolean(cloudName && apiKey && apiSecret);

if (cloudinaryEnabled) {
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
}

// Turns a Multer file into the document record stored on the provider.
export async function persistFile(file, kind = 'other') {
  const base = {
    kind,
    originalName: String(file.originalname || 'document').slice(0, 120),
    mimeType: file.mimetype,
    size: file.size,
  };
  if (!cloudinaryEnabled) return { ...base, storage: 'local', path: file.filename };

  // type "authenticated" = not reachable by a plain URL; access needs a signed URL from our API.
  const res = await cloudinary.uploader.upload(file.path, {
    folder: 'sahulat/provider-docs',
    resource_type: 'auto',
    type: 'authenticated',
  });
  await fs.unlink(file.path).catch(() => {});
  return { ...base, storage: 'cloudinary', publicId: res.public_id, resourceType: res.resource_type, format: res.format };
}

// Returns how to deliver a stored document to an authorised viewer.
export function resolveDocument(doc) {
  if (doc.storage === 'cloudinary') {
    const url = cloudinary.url(doc.publicId, {
      resource_type: doc.resourceType || 'image',
      type: 'authenticated',
      sign_url: true,
      secure: true,
      format: doc.format,
    });
    return { redirect: url };
  }
  return { file: path.basename(doc.path), root: UPLOAD_DIR, mimeType: doc.mimeType, name: doc.originalName };
}

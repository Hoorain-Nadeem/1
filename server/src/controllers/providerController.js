import { Provider } from '../models/Provider.js';
import { Service } from '../models/Service.js';
import { Review } from '../models/Review.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireInt, requireObjectId, requireString } from '../utils/validate.js';
import { persistFile, resolveDocument } from '../services/storage.js';
import { removeFiles } from '../middleware/upload.js';
import { notify } from '../services/notify.js';
import { emitToAdmins } from '../services/socket.js';
import { publicProvider } from './catalogController.js';

const DOC_KINDS = ['cnic', 'certificate', 'photo', 'other'];

export const myProfile = asyncHandler(async (req, res) => {
  const provider = await Provider.findOne({ user: req.user._id }).populate('service');
  res.json({ provider });
});

// Provider applies (or re-applies after rejection) with documents.
export const apply = asyncHandler(async (req, res) => {
  const files = req.files || [];
  try {
    const serviceId = requireObjectId(req.body.serviceId, 'Service');
    const service = await Service.findById(serviceId);
    if (!service) throw new ApiError(400, 'Unknown service');

    const areasServed = String(req.body.areasServed || '')
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (areasServed.length === 0) throw new ApiError(400, 'Enter at least one area you serve');

    const yearsExperience = requireInt(req.body.yearsExperience ?? '0', 'Years of experience', { min: 0, max: 60 });
    const bio = typeof req.body.bio === 'string' ? req.body.bio.trim().slice(0, 500) : '';
    if (files.length === 0) throw new ApiError(400, 'Upload at least one document (CNIC, certificate or photo)');

    const existing = await Provider.findOne({ user: req.user._id });
    if (existing && existing.status !== 'rejected') {
      throw new ApiError(409, existing.status === 'verified' ? 'You are already verified' : 'Your application is already under review');
    }

    const kinds = String(req.body.documentKinds || '').split(',').map((k) => k.trim());
    const documents = [];
    for (let i = 0; i < files.length; i++) {
      documents.push(await persistFile(files[i], DOC_KINDS.includes(kinds[i]) ? kinds[i] : 'other'));
    }

    const fields = { service: service._id, areasServed, yearsExperience, bio, documents, status: 'pending' };
    const provider = existing
      ? await Provider.findByIdAndUpdate(existing._id, { $set: fields, $unset: { rejectionReason: 1 } }, { new: true })
      : await Provider.create({ user: req.user._id, ...fields });

    emitToAdmins('provider:applied', { providerId: String(provider._id), name: req.user.name });
    res.status(201).json({ provider });
  } catch (err) {
    removeFiles(files); // do not leave orphan files when validation fails
    throw err;
  }
});

export const getProvider = asyncHandler(async (req, res) => {
  requireObjectId(req.params.id, 'provider id');
  const provider = await Provider.findOne({ _id: req.params.id, status: 'verified' })
    .populate('user', 'name')
    .populate('service', 'name category minPrice maxPrice');
  if (!provider) throw new ApiError(404, 'Provider not found');
  res.json({ provider: publicProvider(provider) });
});

export const providerReviews = asyncHandler(async (req, res) => {
  requireObjectId(req.params.id, 'provider id');
  const reviews = await Review.find({ provider: req.params.id }).sort({ createdAt: -1 }).limit(30).select('-customer');
  res.json({ reviews });
});

// Documents are private. Only the provider who uploaded them and admins can open them.
export const downloadDocument = asyncHandler(async (req, res) => {
  requireObjectId(req.params.id, 'provider id');
  requireObjectId(req.params.docId, 'document id');
  const provider = await Provider.findById(req.params.id);
  if (!provider) throw new ApiError(404, 'Provider not found');
  const isOwner = String(provider.user) === String(req.user._id);
  if (req.user.role !== 'Admin' && !isOwner) throw new ApiError(403, 'You cannot open these documents');
  const doc = provider.documents.id(req.params.docId);
  if (!doc) throw new ApiError(404, 'Document not found');

  const target = resolveDocument(doc);
  if (target.redirect) return res.redirect(target.redirect);
  res.setHeader('Content-Type', target.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', 'inline');
  res.sendFile(target.file, { root: target.root });
});

// ---- Admin side ----
export const adminListProviders = asyncHandler(async (req, res) => {
  const filter = {};
  if (['pending', 'verified', 'rejected'].includes(req.query.status)) filter.status = req.query.status;
  const providers = await Provider.find(filter)
    .populate('user', 'name email phone')
    .populate('service', 'name category')
    .sort({ createdAt: -1 })
    .limit(200);
  res.json({ providers });
});

export const verifyProvider = asyncHandler(async (req, res) => {
  requireObjectId(req.params.id, 'provider id');
  const provider = await Provider.findByIdAndUpdate(
    req.params.id,
    { $set: { status: 'verified', verifiedAt: new Date(), reviewedBy: req.user._id }, $unset: { rejectionReason: 1 } },
    { new: true }
  );
  if (!provider) throw new ApiError(404, 'Provider not found');
  await notify(provider.user, {
    type: 'provider:verified',
    title: 'You are verified',
    message: 'Your documents were approved. You can now receive jobs.',
  });
  res.json({ provider });
});

export const rejectProvider = asyncHandler(async (req, res) => {
  requireObjectId(req.params.id, 'provider id');
  const reason = requireString(req.body.reason, 'Reason', { min: 3, max: 300 });
  const provider = await Provider.findByIdAndUpdate(
    req.params.id,
    { $set: { status: 'rejected', rejectionReason: reason, reviewedBy: req.user._id }, $unset: { verifiedAt: 1 } },
    { new: true }
  );
  if (!provider) throw new ApiError(404, 'Provider not found');
  await notify(provider.user, {
    type: 'provider:rejected',
    title: 'Application not approved',
    message: `Reason: ${reason}. You can upload new documents and apply again.`,
  });
  res.json({ provider });
});

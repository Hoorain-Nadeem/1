import { Service } from '../models/Service.js';
import { Provider } from '../models/Provider.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex, isObjectId } from '../utils/validate.js';

export const listServices = asyncHandler(async (_req, res) => {
  const services = await Service.find({ active: true }).sort({ category: 1, name: 1 });
  res.json({ services });
});

// Public shape of a provider: no documents, no user email/phone.
export function publicProvider(p) {
  const o = p.toObject ? p.toObject() : p;
  return {
    _id: o._id,
    name: o.user?.name,
    service: o.service,
    areasServed: o.areasServed,
    yearsExperience: o.yearsExperience,
    bio: o.bio,
    verified: o.status === 'verified', // the "Verified" badge customers see
    ratingAvg: o.ratingAvg,
    ratingCount: o.ratingCount,
  };
}

// Customers only ever see verified providers.
export const listProviders = asyncHandler(async (req, res) => {
  const filter = { status: 'verified' };
  if (isObjectId(req.query.service)) filter.service = req.query.service;
  if (typeof req.query.area === 'string' && req.query.area.trim()) {
    filter.areasServed = new RegExp(`^${escapeRegex(req.query.area.trim())}$`, 'i');
  }
  const providers = await Provider.find(filter)
    .populate('user', 'name')
    .populate('service', 'name category minPrice maxPrice')
    .sort({ ratingAvg: -1, yearsExperience: -1 })
    .limit(60);
  res.json({ providers: providers.map(publicProvider) });
});

export const areas = asyncHandler(async (_req, res) => {
  const list = await Provider.distinct('areasServed', { status: 'verified' });
  res.json({ areas: list.sort() });
});

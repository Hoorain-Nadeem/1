// Seeds demo data from the (synthetic) Sahulat Data Pack: services.csv and providers.json
// plus one account per role and some generated demo bookings so the dashboard is not empty.
// WARNING: wipes the Sahulat collections first. Refuses to run when NODE_ENV=production.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import './config/env.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';
import { Service } from './models/Service.js';
import { Provider } from './models/Provider.js';
import { Wallet } from './models/Wallet.js';
import { Booking } from './models/Booking.js';
import { BookingStatusEvent } from './models/BookingStatusEvent.js';
import { Payment } from './models/Payment.js';
import { WalletTxn } from './models/WalletTxn.js';
import { Notification } from './models/Notification.js';
import { Review } from './models/Review.js';
import { Counter } from './models/Counter.js';
import { Session } from './models/Session.js';
import { nextTrackingNumber } from './services/tracking.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(__dirname, '../data');

if (env.nodeEnv === 'production') {
  console.error('Refusing to seed in production.');
  process.exit(1);
}

const hash = (pw) => bcrypt.hash(pw, 10);
const pick = (arr, i) => arr[i % arr.length];

// Small deterministic pseudo-random so every seed run looks the same.
let seedState = 42;
const rand = () => {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296;
  return seedState / 4294967296;
};

function readServices() {
  const [, ...lines] = fs.readFileSync(path.join(DATA, 'services.csv'), 'utf8').trim().split(/\r?\n/);
  return lines.map((line) => {
    const [code, category, name, min, max] = line.split(',');
    return { code, category, name, minPrice: Number(min), maxPrice: Number(max) };
  });
}

async function main() {
  await connectDB();
  await Promise.all(
    [User, Service, Provider, Wallet, Booking, BookingStatusEvent, Payment, WalletTxn, Notification, Review, Counter, Session].map(
      (m) => m.collection.deleteMany({})
    )
  );
  // Make sure unique / partial indexes exist before inserting.
  await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).init()));

  // ---- Services ----
  const services = await Service.insertMany(readServices());
  const byCode = Object.fromEntries(services.map((s) => [s.code, s]));

  // ---- Core accounts (one per role) ----
  const adminPw = await hash(process.env.SEED_ADMIN_PASSWORD || 'Admin@12345');
  const customerPw = await hash(process.env.SEED_CUSTOMER_PASSWORD || 'Customer@12345');
  const providerPw = await hash(process.env.SEED_PROVIDER_PASSWORD || 'Provider@12345');

  await User.create({ name: 'Sahulat Admin', email: 'admin@sahulat.pk', passwordHash: adminPw, role: 'Admin' });

  const customers = [];
  const customerNames = ['Areeba Memon', 'Yasir Mirza', 'Hina Qureshi', 'Bilal Shaikh', 'Sana Ansari'];
  for (let i = 0; i < customerNames.length; i++) {
    const c = await User.create({
      name: customerNames[i],
      email: i === 0 ? 'customer@sahulat.pk' : `customer${i + 1}@sahulat.pk`,
      phone: `0300-55500${10 + i}`,
      area: 'Gulshan-e-Iqbal',
      passwordHash: customerPw,
      role: 'Customer',
    });
    await Wallet.create({ user: c._id, balance: 50000 });
    customers.push(c);
  }

  // ---- Providers from the Data Pack: up to 3 verified per service + 3 pending applicants ----
  const raw = JSON.parse(fs.readFileSync(path.join(DATA, 'providers.json'), 'utf8'));
  const perService = {};
  const chosen = [];
  for (const p of raw) {
    if (!p.verified) continue;
    perService[p.service_id] = (perService[p.service_id] || 0) + 1;
    if (perService[p.service_id] <= 3) chosen.push({ ...p, status: 'verified' });
  }
  raw.filter((p) => !p.verified).slice(0, 3).forEach((p) => chosen.push({ ...p, status: 'pending' }));

  const providers = [];
  for (let i = 0; i < chosen.length; i++) {
    const p = chosen[i];
    const service = byCode[p.service_id];
    if (!service) continue;
    const user = await User.create({
      name: p.provider_name,
      email: `provider${String(i + 1).padStart(2, '0')}@sahulat.pk`,
      phone: `0311-77700${String(i).padStart(2, '0')}`,
      passwordHash: providerPw,
      role: 'Provider',
    });
    providers.push(
      await Provider.create({
        user: user._id,
        service: service._id,
        areasServed: p.areas_served.split(';').map((a) => a.trim()),
        yearsExperience: p.years_experience,
        bio: `${service.name} specialist with ${p.years_experience} years of experience.`,
        status: p.status,
        verifiedAt: p.status === 'verified' ? new Date() : undefined,
        ratingAvg: p.status === 'verified' ? p.rating_avg : 0,
        ratingCount: p.status === 'verified' ? 8 + Math.floor(rand() * 30) : 0,
      })
    );
  }
  const verified = providers.filter((p) => p.status === 'verified');

  // ---- Demo bookings spread over the last 60 days ----
  const statusPlans = [
    ['Requested'],
    ['Requested', 'Accepted'],
    ['Requested', 'Accepted', 'On the way'],
    ['Requested', 'Accepted', 'On the way', 'In Progress'],
    ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'],
    ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'],
    ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'],
    ['Requested', 'Cancelled'],
    ['Requested', 'Accepted', 'Cancelled'],
  ];
  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();

  for (let n = 0; n < 70; n++) {
    const provider = pick(verified, Math.floor(rand() * verified.length));
    const service = services.find((s) => String(s._id) === String(provider.service));
    const customer = pick(customers, n);
    const providerUser = await User.findById(provider.user);
    const plan = pick(statusPlans, Math.floor(rand() * statusPlans.length));
    const created = new Date(now - Math.floor(rand() * 60) * DAY - Math.floor(rand() * DAY));
    const price = Math.round((service.minPrice + rand() * (service.maxPrice - service.minPrice)) / 50) * 50;
    const finalStatus = plan[plan.length - 1];
    const wasAccepted = plan.includes('Accepted');
    const paid = wasAccepted && finalStatus !== 'Cancelled' && finalStatus !== 'Requested' && rand() < 0.85;

    const booking = new Booking({
      trackingNumber: await nextTrackingNumber(created),
      customer: customer._id,
      provider: provider._id,
      providerUser: provider.user,
      service: service._id,
      customerName: customer.name,
      customerPhone: customer.phone,
      providerName: providerUser.name,
      serviceName: service.name,
      category: service.category,
      area: pick(provider.areasServed, Math.floor(rand() * 10)),
      address: `House ${10 + n}, Street ${1 + (n % 12)}, Karachi`,
      notes: n % 4 === 0 ? 'Please call before arriving.' : '',
      scheduledFor: new Date(created.getTime() + DAY),
      price,
      status: finalStatus,
      paymentStatus: paid ? 'paid' : 'unpaid',
      paidAt: paid ? new Date(created.getTime() + 3600 * 1000) : undefined,
      createdAt: created,
      updatedAt: created,
    });
    await booking.save({ timestamps: false });

    await BookingStatusEvent.insertMany(
      plan.map((to, i) => ({
        booking: booking._id,
        from: i === 0 ? null : plan[i - 1],
        to,
        actor: to === 'Requested' ? customer._id : provider.user,
        actorName: to === 'Requested' ? customer.name : providerUser.name,
        actorRole: to === 'Requested' ? 'Customer' : 'Provider',
        at: new Date(created.getTime() + i * 45 * 60 * 1000),
      }))
    );

    if (paid) {
      await Payment.create({
        booking: booking._id,
        customer: customer._id,
        amount: price,
        status: 'paid',
        idempotencyKey: `seed-payment-${n}`,
        bookingLock: String(booking._id),
        paidAt: booking.paidAt,
      });
    }
  }

  console.log('\nSeed complete. Demo logins:');
  console.log('  Admin     admin@sahulat.pk      /', process.env.SEED_ADMIN_PASSWORD || 'Admin@12345');
  console.log('  Customer  customer@sahulat.pk   /', process.env.SEED_CUSTOMER_PASSWORD || 'Customer@12345');
  console.log('  Provider  provider01@sahulat.pk /', process.env.SEED_PROVIDER_PASSWORD || 'Provider@12345');
  console.log(`  (${verified.length} verified providers: provider01 ... provider${String(verified.length).padStart(2, '0')}; last 3 are pending applicants)`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});

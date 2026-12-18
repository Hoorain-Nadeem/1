# Sahulat services platform

MERN + Socket.IO build of the Sahulat services marketplace (FemHack 2026, task MWAD-F).
Customers book home and health services, providers manage jobs live, admins run the marketplace.
Every protected action is checked on the **server** by role and by ownership.

> **AI tools declaration (required by the event rules):** *Write here which AI assistants you used and for what, e.g. "Claude was used to generate the first scaffold; I reviewed and modified every file."*
> You must be able to explain every line you submit. Read the code and the "How it works" section below before the viva.

## Stack

React + Vite, Tailwind CSS, React Router, Context API, Axios, React Hook Form, socket.io-client, qrcode.react,
three.js + React Three Fiber and GSAP ScrollTrigger (landing page), SweetAlert2 and react-hot-toast (alerts)
Node.js + Express, Mongoose, cookie sessions (no JWT), bcryptjs, Socket.IO, Multer (+ optional Cloudinary), helmet, express-rate-limit
MongoDB

## Run it

Needs Node 18+ and a running MongoDB (local or Atlas).

```bash
# 1. API
cd server
cp .env.example .env        # then edit MONGODB_URI and ADMIN_INVITE_CODE
npm install
npm run seed                # loads the Data Pack services + providers and demo accounts
npm run dev                 # http://localhost:5000

# 2. Web app (second terminal)
cd client
npm install
npm run dev                 # http://localhost:5173  (proxies /api and /socket.io to :5000, so cookies are first-party)
```

### Seeded logins

| Role | Email | Password |
|---|---|---|
| Admin | admin@sahulat.pk | Admin@12345 |
| Customer | customer@sahulat.pk (wallet PKR 50,000) | Customer@12345 |
| Provider (verified) | provider01@sahulat.pk … provider51@sahulat.pk | Provider@12345 |
| Provider (pending review) | provider52@sahulat.pk … provider54@sahulat.pk | Provider@12345 |

The seed also creates 70 generated demo bookings so the admin dashboard has data.
To create another admin in the UI, choose "Admin" on the sign-up page and enter `ADMIN_INVITE_CODE` from your `.env`.

## Landing page: the scroll-driven 3D story

Signed-out visitors see a cinematic landing page at `/` (`client/src/pages/Landing.jsx`, `client/src/landing/`).
One number, `journey.t` (0 to 6), is scrubbed by GSAP ScrollTrigger from the page scroll. The camera, every 3D object and every text card is a pure function of that number, so scrolling backwards replays the film exactly.

| Chapter | 3D scene | What it explains | Interactive demo |
|---|---|---|---|
| Hero | A house with six services orbiting it (hover or tap them) | What Sahulat is | Hover captions |
| 1 Trust | Documents fly into a hexagon badge, a check mark appears | Provider verification | Upload documents, play admin |
| 2 Tracking | A marker travels a route and lights five status nodes | Booking lifecycle and permanent history | Advance the status |
| 3 Payment | Two requests reach a gate, one is absorbed, one bounces, one coin leaves | Idempotent payment | Press Pay, then Retry |
| 4 Alerts | A bell sends waves that flash three phones | Real-time notifications | Simulate a booking, mark read |
| 5 Control | Bars rise out of a grid | Admin dashboard | Filter by status |
| CTA | A portal of rings around the house | Sign up | Buttons |

Between chapters the camera dives into the current object, which shrinks and twists away, then flies to the next one, which grows into place. Text cards move and scale with the camera instead of fading in on a timer.
Performance: three.js is lazy-loaded only for signed-out visitors, device pixel ratio is capped, particle count is lowered on small or low-core devices, and objects far from the camera skip their animation work.
Accessibility: with `prefers-reduced-motion` or without WebGL the page falls back to plain stacked sections with the same demos. Pacing is one constant, `VH_PER_STAGE` in `landing/journey.js`.

## App layout and alerts

- Large screens (1024px and up) use a fixed left sidebar. Smaller screens use a top bar with a slide-in menu.
- Pages are responsive from phone widths up (tables scroll sideways, grids collapse, inputs use 16px text on phones to prevent zoom).
- Toasts (react-hot-toast) report quick results and incoming live notifications (click to open the booking). SweetAlert2 dialogs are used for decisions (cancel, decline, verify, reject with reason) and important results (payment, application sent).

## Live demo script (request to completion)

1. Window A: sign in as `customer@sahulat.pk`. Window B (private window): sign in as `provider01@sahulat.pk`.
2. A: pick provider01's service on *Book a service*, choose Book, fill the form, send.
3. B: a toast and the bell count appear instantly (new-job alert). Open the job, optionally set a quote, **Accept job**.
4. A: the tracker on the booking page moves to *Accepted* by itself. Press **Pay from wallet** (press twice quickly to show idempotency), then open the receipt and scan the QR.
5. B: *I'm on the way*, *Start the job*, *Mark completed*. A watches every step live.
6. A: leave a review. Admin: check the dashboard counts, filter bookings, export CSV.

## Requirement map

| Rubric item | Where |
|---|---|
| Cookie sessions, bcrypt, RBAC | `server/src/services/session.js`, `middleware/auth.js`, `csrf.js`, `ownership.js`, `controllers/authController.js` |
| Admin invite code | `authController.register` (timing-safe compare against `ADMIN_INVITE_CODE`) |
| Provider docs + verify/reject | `middleware/upload.js`, `services/storage.js`, `controllers/providerController.js` |
| Booking lifecycle + history | `utils/bookingFlow.js`, `services/bookingService.js`, `models/BookingStatusEvent.js` |
| Tracking number SH-2026-0001 | `services/tracking.js` (atomic counter per year) |
| Socket.IO + stored notifications | `services/socket.js`, `services/notify.js`, `models/Notification.js` |
| Wallet + idempotency + receipt | `services/paymentService.js`, `models/Payment.js`, `Receipt.jsx` |
| Admin dashboard | `controllers/adminController.js`, `AdminDashboard.jsx`, `AdminBookings.jsx` |
| Stretch: QR + public tracking | `Receipt.jsx`, `controllers/publicController.js`, `Track.jsx` |
| Stretch: reviews + rating aggregate | `bookingController.createReview` |
| Stretch: CSV export | `adminController.exportBookingsCsv` |
| Not built | PDF export, provider availability calendar |

## How it works (viva notes)

**Auth.** Passwords are hashed with bcrypt (12 rounds, via `bcryptjs`). Login creates a **session**: a random 32-byte id is stored (as a SHA-256 hash) in the `Session` collection and sent to the browser in an `httpOnly` cookie. There is no JWT and nothing is kept in `localStorage`. The `protect` middleware looks the cookie up in MongoDB and **loads the user**, so a disabled account or changed role takes effect at once, and logout really ends the session (the row is deleted). Sessions also expire by themselves (TTL index, `SESSION_DAYS`).

**CSRF.** Browsers attach cookies automatically, so every POST/PATCH/DELETE must carry the header `X-Requested-With: sahulat` and, if the browser sends an `Origin`, it must be listed in `CLIENT_ORIGIN` (`middleware/csrf.js`). The cookie is `Secure` + `SameSite=None` in production and `Lax` on localhost. `authorize('Admin')` gates whole route files. Login always runs a bcrypt comparison (against a dummy hash for unknown emails) and returns one generic error, so it does not reveal which emails exist.

**Ownership.** `canAccessBooking(user, booking)` is the one function that decides who may see a booking: its customer, its provider, or an admin. REST uses it through `loadBooking`; sockets use it before letting a client join `booking:<id>`. A provider also does not see the customer's address or phone until they accept the job.

**Status changes.** `changeStatus()` checks the allowed transition for the caller's role (`canTransition`), then updates with a compare-and-set (`findOneAndUpdate({_id, status: from})`), so two simultaneous actions cannot both win. Each change appends a `BookingStatusEvent`. That model blocks update and delete operations in Mongoose hooks.

**Idempotent payment.** The client sends `Idempotency-Key`. The server first inserts a `pending` Payment. Two unique indexes protect it: `(customer, idempotencyKey)` means a retry finds the same row and returns the stored result (`replayed: true`, no new charge); `bookingLock` means a booking can only ever have one live payment even if someone uses a different key. The wallet is debited with `findOneAndUpdate({balance: {$gte: amount}}, {$inc: {balance: -amount}})`, which is atomic and cannot overdraw.

**Real-time.** The session cookie is sent in the Socket.IO handshake and checked before the connection is accepted. On Vercel there are no sockets (see below): the app polls instead. Every notification is saved first (so it survives being offline), then pushed to the user's room. The unread count is recalculated from the database each time.

**Uploads.** Multer saves only PDF/JPG/PNG up to 1.5 MB each (Vercel caps a request at about 4.5 MB) under a random server-chosen name. Files are never served as static files. They are opened through `GET /api/providers/:id/documents/:docId`, which only the owner or an admin can call. With Cloudinary credentials the files are uploaded as `authenticated` assets and opened through short signed URLs.

**Other protections.** helmet, CORS allow-list, rate limits on login/sign-up and on the public tracking route, request body size limit, a sanitizer that strips `$` and `.` keys (NoSQL injection), CSV cells that start with `=`, `+`, `-` or `@` are neutralised, strict id validation.

## Deploying on Vercel (backend and frontend as two projects)

**1. Backend project** (Root Directory `server`, Framework Preset *Other*, no build command). Uses `server/api/index.js` + `server/vercel.json`.
Environment variables: `MONGODB_URI`, `CLIENT_ORIGIN` (the frontend URL, e.g. `https://my-app.vercel.app`, no trailing slash), `ADMIN_INVITE_CODE`, `NODE_ENV=production`, `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET` (needed: Vercel's disk is temporary). In MongoDB Atlas > Network Access allow `0.0.0.0/0`.
Check `https://YOUR-BACKEND.vercel.app/api/health`: it should show `"db":"connected"` and your frontend URL under `allowedOrigins`.

**2. Seed the database from your own computer** (the seed refuses to run when `NODE_ENV=production`): put the Atlas `MONGODB_URI` in `server/.env`, keep `NODE_ENV=development`, run `npm run seed`.

**3. Frontend project** (Root Directory `client`, Framework Vite). Open `client/vercel.json` and replace `YOUR-BACKEND-PROJECT.vercel.app` with your backend's domain, commit, deploy. Leave `VITE_API_URL` and `VITE_SOCKET_URL` empty. The site then calls `/api/...` on its own domain and Vercel forwards it to the backend, which makes the login cookie first-party (two different `*.vercel.app` projects are *different sites*, and Safari/Chrome block cookies between them).

**If login works but every page says you are not authorised:** open the browser DevTools > Network, click the failing request and check (a) `/api/auth/login` returns a `Set-Cookie: sahulat_sid` header, (b) later requests send a `Cookie` header, (c) the message of a 403 (it names a wrong origin or missing header). Most often `CLIENT_ORIGIN` does not exactly match the frontend address.

## Known limitations (honest list)

- **This code was generated without being run.** The environment it was written in had no network access, so `npm install`, `vite build` and a real browser test were not possible. Server files pass `node --check`; every client file parses with esbuild and has no undefined identifiers (checked with the TypeScript compiler). The 3D scene has never been rendered, so expect to tune camera distances, object sizes and pacing (`VH_PER_STAGE`) after first run. Test every flow in the demo script before submitting.
- Payment and refund are several separate database writes, not one transaction (MongoDB transactions need a replica set). If the server crashes between debiting the wallet and marking the payment `paid`, a `pending` payment is left behind that needs manual reconciliation.
- Tracking numbers come from a counter, so a booking that fails after the number is issued leaves a gap.
- Cookie sessions need a correct `CLIENT_ORIGIN`. In-memory rate limits on serverless are per instance, so they are only a partial protection.
- **On Vercel, Socket.IO cannot work** (functions do not keep connections open). The app switches to polling (notifications every 12 s, booking pages every 8 s). For true live updates host the API on Render/Railway and set `VITE_SOCKET_URL`.
- The status history is append-only at application level. For real protection also remove update/delete rights from the database user.
- No automated tests. Postman collection is in `postman/` and covers every endpoint, including negative cases (403, 409).
- Wallet and revenue are simulated. No real money moves.
- Urdu UI is not implemented (English only).
- Seeded providers have no uploaded documents.

## API overview

See `postman/Sahulat.postman_collection.json` (import it, run `npm run seed` first, then run the folders in order). Main routes:

`POST /api/auth/register|login|logout`, `GET /api/auth/me`
`GET /api/services`, `GET /api/providers`, `GET /api/areas`
`POST /api/providers/apply` (multipart), `GET /api/providers/me`, `GET /api/providers/:id/documents/:docId`
`POST /api/bookings`, `GET /api/bookings`, `GET /api/bookings/:id`, `PATCH /api/bookings/:id/status`, `POST /api/bookings/:id/pay`, `GET /api/bookings/:id/receipt`, `POST /api/bookings/:id/review`
`GET /api/wallet`, `POST /api/wallet/topup`
`GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
`GET /api/admin/stats|bookings|providers|export/bookings.csv`, `PATCH /api/admin/providers/:id/verify|reject`
`GET /api/public/track/:trackingNumber`

Architecture diagram: `docs/ARCHITECTURE.md` (Mermaid, renders on GitHub).

## Data

Services and providers come from the synthetic Sahulat Data Pack (`server/data/`). No real people. No secrets are committed: copy `.env.example` to `.env`.

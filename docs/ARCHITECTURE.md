# Sahulat architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (React + Vite + Tailwind)"]
    UI["Pages + React Router"]
    CTX["AuthContext / SocketContext"]
    AX["Axios (session cookie)"]
    SC["socket.io-client (cookie in handshake, optional)"]
    UI --> CTX
    CTX --> AX
    CTX --> SC
  end

  subgraph Server["Node.js + Express"]
    MW["helmet, cors, rate-limit, sanitize"]
    AUTH["csrfGuard + protect (session cookie) + authorize(role)"]
    OWN["loadBooking (ownership)"]
    CTL["Controllers"]
    SVC["Services: bookingService, paymentService, notify, tracking, storage"]
    SIO["Socket.IO server (cookie auth, rooms) - not on Vercel"]
    MW --> AUTH --> OWN --> CTL --> SVC
    SVC --> SIO
  end

  DB[("MongoDB (Mongoose)")]
  FS[("Provider documents: local disk or Cloudinary (private)")]

  AX -- "REST /api/*" --> MW
  SC -- "WebSocket" --> SIO
  SVC --> DB
  SVC --> FS
  SIO -- "booking:status, job:new, notification:new" --> SC
```

## Real-time rooms

| Room | Who joins | Used for |
|---|---|---|
| `user:<id>` | every authenticated socket, automatically | notifications, unread count, new-job alerts, list refresh |
| `booking:<id>` | a client that sends `booking:watch`, only if the server confirms it may see that booking | live status on the booking page |
| `admins` | Admin sockets | dashboard refresh, new provider applications |

## Booking state machine

```
Requested -> Accepted -> On the way -> In Progress -> Completed
    |            |            |             |
    +------------+------------+-------------+--> Cancelled (rules differ per role)
```

Every change writes one row to `BookingStatusEvent`, which refuses updates and deletes.

## Money flow

1. Provider accepts and may set the final quote (inside the service's price range).
2. Customer pays from the wallet with an `Idempotency-Key`.
3. A `Payment` row is created first (unique on customer + key, and unique `bookingLock`), then the wallet is debited atomically (`balance >= amount` in the filter), then the payment is marked paid.
4. If the booking is cancelled after payment, the payment flips to `refunded` atomically and the wallet is credited once.

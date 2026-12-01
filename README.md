# 🎉 EventHive – Event & Ticket Booking Platform API

> **Assignment 2 submission** — a scalable, modular backend for managing community events,
> ticket reservations with seat-count inventory, and role-based event organization.

- **Live deployment:** `https://eventhive-api.vercel.app` *(update after deploying — see Deployment)*
- **Interview video:** `https://drive.google.com/...` *(update with your public link)*
- **Tech stack:** Node.js 24 · TypeScript (strict) · Express 5 · PostgreSQL on NeonDB (`pg` Pool, raw parameterized SQL) · bcrypt · jsonwebtoken · Zod

---

## 📌 Project Overview

EventHive exposes 10 REST endpoints under `/api/v1` covering three modules:

- **Auth** — register (attendee/organizer) and log in with JWT.
- **Events** — organizers create/update/delete their own events; everyone can browse/search.
- **Bookings** — any authenticated user books tickets with automatic seat validation,
  sees their own booking history, and cancels bookings (seats are returned).

Architecture is **feature-based & layered** (`route → controller → service → repository`) with a
centralized error handler (`AppError`) and JWT auth middleware that accepts both
`Authorization: Bearer <token>` and `Authorization: <token>`.

---

## 🛠️ Setup Instructions

### 1. Prerequisites

- Node.js 22+ (24.x recommended)
- A NeonDB project (free tier is fine) — https://neon.tech

### 2. Install & configure

```bash
git clone https://github.com/yourusername/eventhive-api
cd eventhive-api
npm install
cp .env.example .env      # then edit the values
```

`.env` variables:

```env
PORT=3001
NODE_ENV=development
DATABASE_URL=postgresql://user:password@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require
JWT_SECRET=long-random-secret
JWT_EXPIRES_IN=7d
```

`DATABASE_URL` comes from the Neon Console (Dashboard → connection string).
For Vercel/serverless use the **pooled** hostname (`-pooler`); the same string
works fine for local dev too.

### 3. Run (development against NeonDB)

```bash
npm run dev           # tsx watch src/server.ts — hot reload, real NeonDB
```

or the compiled path:

```bash
npm run build         # compiles TypeScript to dist/
npm start             # runs dist/server.js
```

The schema (tables, CHECK/UNIQUE/FK constraints, triggers, indexes) lives in `src/db/schema.ts`
(embedded copy of `migrations/init.sql`) and is applied automatically at startup —
no manual step required. `npm run migrate` applies it standalone if you ever need to.

For development with auto-reload: `npm run dev` (tsx watch, straight against NeonDB).

---

## 📂 Folder Structure

```text
├── README.md
├── package.json
├── tsconfig.json
├── .env.example
├── vercel.json                 # serverless deploy config (route rewrites)
├── api/index.js                # Vercel entry: delegates to compiled dist/app.js
├── migrations/init.sql         # schema reference (auto-applied via src/db/schema.ts)
├── tests/integration.test.mjs  # 69 live checks for all 10 endpoints
└── src/
    ├── app.ts                 # express app: json parsing, routes, error middleware
    ├── server.ts              # boots migrations + listens, graceful shutdown
    ├── config/
    │   ├── db.ts              # pg Pool (NeonDB SSL, serverless-safe sizing), withTransaction
    │   └── env.ts             # zod-validated environment variables
    ├── db/
    │   ├── schema.ts          # embedded schema DDL (idempotent)
    │   ├── migrate.ts         # cached migration bootstrap (used by server + Vercel entry)
    │   └── migrate-cli.ts     # `npm run migrate` standalone CLI
    ├── middleware/
    │   ├── auth.middleware.ts         # authenticate / requireRole (Bearer or raw token)
    │   ├── validate.middleware.ts     # zod body/query/param validation -> 400 envelope
    │   └── error.middleware.ts        # centralized 4-arg error handler
    ├── types/index.ts          # row types + serializers (envelope shapes)
    ├── utils/                  # AppError, asyncHandler, params helper
    └── modules/
        ├── auth/               # auth.{routes,controller,service,repository,validation}.ts
        ├── event/              # event.{routes,controller,service,repository,validation}.ts
        └── booking/            # booking.{routes,controller,service,repository,validation}.ts
```

---

## 🔐 Authentication

- JWT payload: `{ "id": <user id>, "role": "attendee" | "organizer" }`
- Token sent in `Authorization` header, with or without the `Bearer` prefix.
- `authenticate` middleware verifies the token and attaches `{ id, role }` to `req.user`
  (typed via an Express `Request` declaration merge in `auth.middleware.ts`).
- `401` missing/invalid/expired token · `403` valid token but wrong role/ownership.

---

## 🌐 API Documentation (10 endpoints)

All responses follow the standard envelopes:

```json
{ "success": true, "message": "Operation description", "data": {} }
{ "success": false, "message": "Error description", "errors": [{ "field": "x", "message": "..." }] }
```

### 1. User Registration — `POST /api/v1/auth/signup` (public)

Body: `name`, `email`, `password`, optional `role` (`attendee`|`organizer`, default `attendee`).

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

**201** returns the created user (id, name, email, role, created_at, updated_at — never the password hash).
Errors: `400` validation · `409` email already registered.

### 2. User Login — `POST /api/v1/auth/login` (public)

Body: `email`, `password`. **200** returns `{ "token": "<JWT>", "user": { id, name, email, role } }`.
Errors: `400` validation · `401` invalid email or password (same message for both cases).

### 3. Create Event — `POST /api/v1/events` (organizer only)

Headers: `Authorization: Bearer <JWT>` (or raw token). Body:

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

`organizer_id` is taken from the decoded JWT (never the body); `available_seats` starts equal to `total_seats`.
**201** returns the created event (`price` as a 2-decimal string). Errors: `400` · `401` · `403` not an organizer.

### 4. List Events — `GET /api/v1/events` (public) · `GET /api/v1/events?search=TypeScript`

`search` is a case-insensitive partial match (ILIKE) on title or description; without it, all events are
returned newest-first. **200** always returns an array (empty when no match).

### 5. Get Single Event — `GET /api/v1/events/:id` (public)

**200** returns the event plus a nested `organizer` object (`id`, `name`, `email`) fetched via JOIN.
Errors: `400` invalid id · `404` not found.

### 6. Update Event — `PATCH /api/v1/events/:id` (owning organizer)

Updatable fields (at least one required): `title`, `description`, `category`, `date`, `location`,
`total_seats`, `price`. Only the provided fields change — the UPDATE is built dynamically but stays
fully parameterized (`$1, $2, ...`).

**Seat rule:** when `total_seats` changes, `available_seats = new_total_seats − confirmed tickets sold`
(rejected with `400` if that would go negative). Changing `price` never touches existing bookings.

**200** returns the updated event. Errors: `400` validation/empty body/seats below sold · `401` · `403` not the owner · `404`.

### 7. Delete Event — `DELETE /api/v1/events/:id` (owning organizer)

Blocked with **400** when any booking with status `confirmed` exists; otherwise the event (and its
cancelled bookings, via cascade) is removed. **200** `{ "success": true, "message": "Event deleted successfully", "data": null }`.
Errors: `400` confirmed bookings exist · `401` · `403` not the owner · `404`.

### 8. Book Tickets — `POST /api/v1/bookings` (attendee or organizer)

Body: `{ "event_id": 1, "tickets_booked": 2 }`.

Business rules applied in order: event exists (`404`) → caller is not the event's organizer (`403`)
→ event date not passed (`400`) → enough available seats (`400`) → `total_price = event.price × tickets_booked`
→ seats decremented and booking inserted as `confirmed` inside one transaction.

**201** returns the booking (`total_price` 2-decimal string). Errors: `400`/`401`/`403`/`404` as above.

### 9. My Bookings — `GET /api/v1/bookings` (authenticated)

Returns only the caller's bookings, newest first, each with a nested `event` object
(`id`, `title`, `date`, `location`). Empty list returns `200` with `"data": []`. Error: `401`.

### 10. Cancel Booking — `PATCH /api/v1/bookings/:id/cancel` (booking owner)

Rules: booking exists (`404`) → belongs to caller (`403`) → not already cancelled (`409`) →
event not passed (`400`) → status set to `cancelled` and `tickets_booked` returned to the event's
`available_seats` (single transaction). **200** returns the cancelled booking.
Errors: `400`/`401`/`403`/`404`/`409`.

---

## 📬 Deployment Guide (Vercel + NeonDB)

1. **Database (NeonDB):** create a project at https://neon.tech → copy the
   **pooled** connection string (host contains `-pooler`) into `DATABASE_URL`.
   Keep `?sslmode=require` at the end. Local dev uses this same string in `.env`.
2. **API (Vercel):** push the repo to GitHub → https://vercel.com → Add New →
   Project → import the repo.
   - Framework preset: **Other** (no preset)
   - Build command: `npm run build`
   - Output directory: (leave default)
   - Install command: `npm install`
3. **Environment variables** (Vercel → Project → Settings → Environment Variables):
   - `DATABASE_URL` = the pooled NeonDB string (with `?sslmode=require`)
   - `JWT_SECRET` = long random secret
   - `JWT_EXPIRES_IN` = `7d`
   - `NODE_ENV` = `production`
4. Deploy. Requests are routed by `vercel.json` to `api/index.js`, which runs the
   compiled Express app (`dist/app.js`) and applies the schema on cold start.
   Verify with `GET https://<your-project>.vercel.app/api/health`.
5. Update the live URL and your interview video link at the top of this README
   before submitting.

Render/Railway also work with the same repo (`npm install && npm run build`, start
`npm start`) — but the included `vercel.json` + `api/` folder make Vercel the
zero-config path.

---

## ✅ Submission Checklist

```text
✅ GitHub Repo (Public):      https://github.com/yourusername/eventhive-api
✅ Live Deployment (Public):  https://eventhive-api.vercel.app
✅ Interview Video (Public):  <your Google Drive / YouTube unlisted link>
```

`tests/integration.test.mjs` runs 69 live checks (all endpoints + error paths) against a running
server: start the server, point `BASE` inside the file at it, then `npm test`.

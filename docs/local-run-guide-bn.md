# লোকাল মেশিনে যাচাই — ধাপে ধাপে (বাংলা)

> এই গাইডের প্রতিটা ধাপ একটা ফ্রেশ unzip-করা কপিতে নিজে চালিয়ে যাচাই করা হয়েছে —
> শেষে ৬৯/৬৯ চেক পাস করেছে। তুমি হুবহু একই কমান্ড চালালে একই ফল পাবে।

---

## ধাপ ০ — প্রস্তুতি (২ মিনিট)

দরকার:
- **Node.js 22+** (24 হলে ভালো) — চেক: `node --version`
- **NeonDB অ্যাকাউন্ট** (https://neon.tech, ফ্রি)

NeonDB-তে ঢুকে **Create Project** করো, তারপর Dashboard থেকে connection string কপি করো:

```
postgresql://neondb_owner:PASS@ep-xxxx-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
```

**জরুরি:** hostname-এ `-pooler` বসাও — `ep-xxxx-123456` → `ep-xxxx-123456-pooler`।
কোড SSL নিজেই অন করে দেয় (`neon.tech` দেখলেই), তাই `?sslmode=require` থাকা-না-থাকা
দুটোতেই চলবে — থাকলে শুধু বেশি নিরাপদ।

## ধাপ ১ — ফোল্ডার unpack + install (৩–৫ মিনিট)

```bash
unzip eventhive-api.zip
cd eventhive-api
npm install
```

**ঠিক আছে যদি:** কিছু warning (audit/fund) দেখাক — স্বাভাবিক। শেষে error না থাকলেই হলো।

## ধাপ ২ — `.env` বসাও

```bash
cp .env.example .env
```

`.env` খুলে এভাবে পূরণ করো (NeonDB-র string-টা তোমারটা):

```env
PORT=3001
NODE_ENV=development
DATABASE_URL=postgresql://neondb_owner:PASS@ep-xxxx-123456-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
JWT_SECRET=আ--লম্বা-random-স্ট্রিং-এখানে
JWT_EXPIRES_IN=7d
```

> `PORT=3001` রাখো — integration test-গুলো ডিফল্ট এই পোর্টে খোঁজে।

## ধাপ ৩ — dev সার্ভার চালাও (NeonDB দিয়েই)

```bash
npm run dev
```

**একটু অপেক্ষা করো** (প্রথমবার NeonDB-তে স্কিমা তৈরি হয়, ৫–১৫ সেকেন্ড)। এই দুই লাইন দেখলেই বুঝবে চলছে:

```
[migrate] schema applied
EventHive API listening on port 3001 (development)
```

এই লাইনগুলো না এলে নিচের "সমস্যা হলে" অংশ দেখো।

ব্রাউজারে **নতুন টার্মিনাল** (server-টা চালু রেখে) খুলে যাচাই:

```bash
curl http://127.0.0.1:3001/api/health
```

**এটা দেখলেই সব ঠিক:**

```json
{"success":true,"message":"EventHive API is healthy","data":null}
```

## ধাপ ৪ — হাতে-কলমে API যাচাই (৪ কমান্�্ড)

```bash
# ১) সাইনআপ (organizer)
curl -X POST http://127.0.0.1:3001/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Sarah Connor","email":"sarah@eventhive.com","password":"securePassword123","role":"organizer"}'
```
প্রতীক্ষিত: `"success": true`, status `201`, data-তে `id/name/email/role/created_at/updated_at` — **password নেই**।

```bash
# ২) লগইন → token কপি করো
curl -X POST http://127.0.0.1:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"sarah@eventhive.com","password":"securePassword123"}'
```
প্রতীক্ষিত: `data.token` (লম্বা JWT string) + `data.user` object।

```bash
# ৩) ইভেন্ট বানাও (TOKEN বসিয়ে)
curl -X POST http://127.0.0.1:3001/api/v1/events \
  -H "Authorization: Bearer TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"TypeScript Advanced Architecture","description":"Deep dive into enterprise TS patterns.","category":"tech","date":"2026-12-10T10:00:00.000Z","location":"Dhaka Tech Hub","total_seats":50,"price":1500}'
```
প্রতীক্ষিত: `201`, `available_seats: 50` (= total_seats), `price: "1500.00"` (string, 2 decimal)।

```bash
# ৪) লিস্ট — পাবলিক, token ছাড়া
curl http://127.0.0.1:3001/api/v1/events
curl "http://127.0.0.1:3001/api/v1/events?search=typescript"
```
প্রতীক্ষিত: `200`, data array-তে তোমরা ইভেন্ট; search-এ case-insensitive partial match।

এগুলো চললে **booking/cancel-ও** পরখো নিঃশ্বাস নাও — বা পুরো স্ক্রিপ্টে যাও (ধাপ ৫)।

## ধাপ ৫ — পুরো ৬৯টা চেক একসাথে

server `npm run dev`-এ চালু থাকা অবস্থায় **অন্য টার্মিনালে**:

```bash
npm test
```

**এটাই আসল যাচাই।** টার্মিনালে শেষ দুই লাইন দেখো:

```
==============================
RESULT: 69 passed, 0 failed
```

এই লাইনটা দেখলেই নিশ্চিত — ১০টা endpoint, সব error path (401/403/404/400/409), business rule
(sold-out, organizer নিজের event book করতে পারে না, cascade delete, seat return) — **সব ঠিক**।

> পোর্ট 3001-এর বদলে অন্য কিছু ব্যবহার করলে:
> `TEST_BASE=http://127.0.0.1:PORT/api/v1 npm test`
> (test-এর BASE এখন environment variable দিয়ে বদলানো যায় — যেমন Vercel URL-এর বিরুদ্ধেও চালাতে পারবে)

## ধাপ ৬ — (অপশনাল) build + production মোড

```bash
npm run build     # tsc — কোনো error না দেখালেই ঠিক
npm start         # dist/server.js চালায় — ধাপ ৩-এর মতোই লাগবে
npm run migrate   # স্ট্যান্ডালোন স্কিমা CLI — "[migrate] schema applied" + "Migration complete."
```

## সমস্যা হলে

| লক্ষণ | কারণ ও সমাধান |
| --- | --- |
| `ECONNREFUSED 127.0.0.1:5432` | `DATABASE_URL`-এ local postgres আছে — NeonDB-র string বসাও |
| `password authentication failed` | Neon string-এর password ভুল — console থেকে আবার কপি করো |
| `SSL / self-signed / certificate` | `?sslmode=require` নেই বা host `-pooler` নয় — string পুরোটা আবার দেখো |
| `ECONNREFUSED ... (server উঠছে না)` | `env.ts` validation fail — `.env`-এ `DATABASE_URL` বা `JWT_SECRET` ফাঁকা কি না দেখো; terminal-এর error message-এই বলে কোনটা |
| হেলথ OK কিন্তু `/api/v1/events` কাজ করছে না | পোর্ট মিলছে না — curl-এ আর `.env`-এ একই `PORT` ব্যবহার করো (test চালাতে চাইলে 3001) |
| 401 আসছে ঠিকঠাক token দিয়েও | `.env`-এর `JWT_SECRET` বদলেছিস server চালু থাকা অবস্থায় — সার্ভার রিস্টার্ট করো |

> প্রথমবার `npm run dev` চালু করার সময় NeonDB-তে টেবিল তৈরির জন্য কয়েক সেকেন্ড লাগবে।
> পরের বার instant।

---

## এখানে যাচাই হয়েছিল এভাবে (আমার রানের রেকর্ড)

| ধাপ | ফল |
| --- | --- |
| unzip → npm install → build | পরিষ্কার — কোনো error নেই |
| `.env` → `npm start` | `[migrate] schema applied` → health JSON ঠিক |
| `npm run dev` (tsx watch) | health JSON ঠিক |
| `npm test` | **69 passed, 0 failed** |
| `npm run migrate` | `Migration complete.` |

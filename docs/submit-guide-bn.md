# EventHive — ধাপে ধাপে সাবমিশন গাইড (বাংলা)

তারিখ মনে রাখো: **৬০ মার্কসের ডেডলাইন ২ ডিসেম্বর ২০২৬, রাত ১১:৫৯।**

এই সেটআপে **একটাই ডাটাবেজ: NeonDB** (dev আর production দুটোতেই), আর deploy হবে **Vercel**-এ।

---

## ধাপ ০ — কোড তোমার পাসে চালাও (dev ও NeonDB দিয়েই)

```bash
cd eventhive-api
npm install
cp .env.example .env
```

`.env` খোলো → `DATABASE_URL`-এর জায়গায় NeonDB-র string বসাও (নিচের ধাপ ১-এ দেখাবো কোথায় পাবে)।
বাকি দুটো রাখো:

```env
JWT_SECRET=কোনো-লম্বা-random-string
JWT_EXPIRES_IN=7d
```

তারপর:

```bash
npm run dev        # tsx watch — ফাইল বদলালে নিজে রিস্টার্ট হবে
```

টার্মিনালে `EventHive API listening on port 3000` দেখলেই চলছে। ব্রাউজারে
`http://localhost:3000/api/health` খোলো → healthy রেসপন্স আসবে।

> স্কিমা নিজে থেকেই তৈরি হয়ে যাবে — কোনো ম্যানুয়াল স্টেপ লাগে না।

---

## ধাপ ১ — NeonDB তৈরি (৫ মিনিট)

1. https://neon.tech → **Sign up** (GitHub দিয়ে ফ্রি)।
2. **Create Project** (region: Singapore-এর মতো কাছের একটা; default রেখেও চলবে)।
3. Dashboard-এ **Connection string** কপি করো। এটা এরকম দেখাবে:

   ```
   postgresql://neondb_owner:PASS@ep-cool-name-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

4. **গুরুত্বপূর্ণ:** hostname-এর মাঝে `-pooler` বসাও — যেমন
   `ep-cool-name-123456` → `ep-cool-name-123456-pooler`। Vercel-এর মতো serverless
   প্ল্যাটফর্মে direct connection একসাথে বেশি খুলে ফেলে; pooled হোস্টনেম সেটা
   সামলায়। এই string-ই dev আর Vercel — দুটোতেই ব্যবহার হবে।

5. সেটাই `.env`-এর `DATABASE_URL`।

## ধাপ ২ — GitHub-এ push (১০+ meaningful commit)

repo-টা তোমার নামে push করো, সব কোড একবারে dump না করে নিচের ধারায়:

```bash
cd eventhive-api
git init && git branch -M main
git add package.json tsconfig.json .env.example vercel.json api/
git commit -m "chore: scaffold TypeScript project with Vercel serverless config"

git add src/config/ src/utils/AppError.ts src/db/schema.ts
git commit -m "feat(config): env validation, NeonDB-ready pg pool and embedded schema"

git add migrations/
git commit -m "feat(db): users/events/bookings schema with constraints and triggers"

git add src/middleware/ src/types/
git commit -m "feat(middleware): JWT auth, zod validation and centralized error handler"

git add src/modules/auth/
git commit -m "feat(auth): signup and login endpoints with bcrypt and JWT"

git add src/modules/event/
git commit -m "feat(events): CRUD endpoints with dynamic seat adjustment logic"

git add src/modules/booking/
git commit -m "feat(bookings): ticket booking, history and cancel with transactional seats"

git add src/app.ts src/server.ts src/db/migrate.ts src/db/migrate-cli.ts
git commit -m "feat(app): wire modules, cached migration bootstrap and CLI"

git add tests/
git commit -m "test: integration suite covering all 10 endpoints and error paths"

git add README.md docs/ curl-test-commands.sh
git commit -m "docs: API documentation, Vercel deploy guide and interview notes"
```

repo **public** রাখতে ভুলো না।

## ধাপ ৩ — Vercel-এ deploy (৫–১০ মিনিট)

1. https://vercel.com → GitHub দিয়ে sign up/login।
2. **Add New → Project** → তোমার `eventhive-api` repo import করো।
3. Settings:
   - Framework Preset: **Other**
   - Build Command: `npm run build`
   - Install Command: `npm install`
4. **Environment Variables** (এখানেই সব বসাও — কোডে কিছু বদলাতে হবে না):

   | Key | Value |
   | --- | --- |
   | `DATABASE_URL` | NeonDB-র pooled string (`?sslmode=require` সহ, পুরোটা) |
   | `JWT_SECRET` | লম্বা random string |
   | `JWT_EXPIRES_IN` | `7d` |
   | `NODE_ENV` | `production` |

5. **Deploy** চাপো। শেষ হলে URL পাবে: `https://eventhive-api.vercel.app` (তোমার নামে)।
6. যাচাই: `https://<your>.vercel.app/api/health` ব্রাউজারে খোলো →
   `{"success":true,"message":"EventHive API is healthy"}` দেখলেই লাইভ ✅

`vercel.json` + `api/index.js` আগে থেকেই repo-তে আছে — Vercel নিজে থেকে routing
সামলে নেবে। ঠান্ডা স্টার্টে প্রথম রিকোয়েস্ট একটু দেরি করতে পারে — স্বাভাবিক।

## ধাপ ৪ — লাইভ যাচাই (curl)

`curl-test-commands.sh`-এ সব কমান্ড আছে; শুধু শুরুতে এটা চালাও:

```bash
BASE_URL=https://<your>.vercel.app ./curl-test-commands.sh
```

অথবা হাতে:

```bash
# অ্যাকাউন্ট খোলো (organizer)
curl -X POST https://<your>.vercel.app/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Sarah Connor","email":"sarah@eventhive.com","password":"securePassword123","role":"organizer"}'

# লগইন → token কপি
curl -X POST https://<your>.vercel.app/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"sarah@eventhive.com","password":"securePassword123"}'

# ইভেন্ট বানাও
curl -X POST https://<your>.vercel.app/api/v1/events \
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"title":"TypeScript Advanced Architecture","description":"Deep dive.","category":"tech","date":"2026-12-20T10:00:00.000Z","location":"Dhaka Tech Hub","total_seats":50,"price":1500}'

# লিস্ট — পাবলিক
curl https://<your>.vercel.app/api/v1/events
```

## ধাপ ৫ — ইন্টারভিউ ভিডিও (নিজে রেকর্ড করো)

`docs/interview-answers.md`-এ ৫টা প্রশ্নের ২–৪ মিনিটের স্ক্রিপ্ট আছে (Q1 JWT + Q3 SQL
injection মূল দুটো, বাকিগুলো backup)। নিজের ভাষায়, ল্যান্ডস্কেপ মোডে, ভালো আলোতে ২টা
প্রশ্ন বেছে রেকর্ড করো। তারপর:

- Google Drive → আপলোড → Share → **Anyone with the link**
- লিংকটা `eventhive-api/README.md`-র উপরে বসাও।

## ধাপ ৬ — ফাইনাল চেকলিস্ট

```text
✅ GitHub Repo public + কমপক্ষে ১০টা commit
✅ /api/health Vercel URL-এ রেসপন্স দিচ্ছে
✅ signup → login → event create → list → book → cancel সব চলছে
✅ README.md-এর উপরে live URL + video link বসানো
✅ লিংকগুলো incognito window-এ খুলে যাচাই করা
```

---

### কোথায় কী আছে

| ফাইল | কাজ |
| --- | --- |
| `eventhive-api/` | সম্পূর্ণ সোর্স কোড (src/, api/, vercel.json, migrations/, tests/, docs/, README.md) |
| `eventhive-api/README.md` | API ডকুমেন্টেশন — GitHub-এ যেমনটা থাকবে |
| `eventhive-api/docs/interview-answers.md` | ৫টা প্রশ্নের উত্তর-স্ক্রিপ্ট (যেকোনো ২টা বলবে) |
| `eventhive-api/docs/submit-guide-bn.md` | এই গাইড |
| `eventhive-api/tests/integration.test.mjs` | ৬৯টা লাইভ চেক (local সার্ভারে চালাও) |
| `eventhive-api/curl-test-commands.sh` | curl স্মোক টেস্ট (BASE_URL বসিয়ে) |

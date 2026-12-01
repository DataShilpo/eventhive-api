# Technical Interview — Answer Scripts (any 2 of 5)

প্রতিটি উত্তর ২–৪ মিনিটের জন্য লেখা। মুখস্থ না করে বোঝা পয়েন্টগুলো (⭐) মনে রাখো —
ক্যামেরায় নিজের ভাষায় বলবে। ভিডিও: ল্যান্ডস্কেপ মোড, ভালো আলো, শান্ত ঘর, মুখ পুরো দৃশ্যমান।

---

## Question 1: JWT Authentication Flow

**Hook (10s):** "JSON Web Token lets our server authenticate a request without storing any
session state — everything the server needs travels inside the token itself."

**Body:**

- ⭐ JWT-এর তিনটা অংশ: header (algorithm), payload (claims — আমাদের ক্ষেত্রে `id` আর `role`), signature।
  তিনটাই base64url-encoded, dots দিয়ে জোড়া।
- ⭐ সাইন করার সময় server তার গোপন `JWT_SECRET` দিয়ে `HMAC-SHA256(header.payload, secret)` বানায়।
  Payload এনক্রিপ্টেড না — কেউ পড়তে পারে, কিন্তু signature ছাড়া বদলাতে পারে না।
- Login-এ আমরা যাচাই করি email+password (bcrypt compare), তারপর `jwt.sign({ id, role }, secret,
  { expiresIn: '7d' })` করে টোকেন ইস্যু করি।
- ⭐ Statelessness: প্রতিটা পরের রিকোয়েস্টে ক্লায়েন্ট `Authorization: Bearer <token>` হেডারে টোকেন পাঠায়।
  সার্ভার কোনো session টেবিল দেখে না — শুধু signature রি-কম্পিউট করে payload-এর সাথে মিলিয়ে `jwt.verify()` চালায়।
  মিললেই বিশ্বাস, কারণ secret শুধু সার্ভার জানে।
- ⭐ Middleware-এ ৩টা ফেইলিওর আলাদা করি: হেডার নেই → 401 "token required"; টোকেন malformed/expired →
  401; verify সফল হলে `req.user = { id, role }` সেট করে পরের handler-এ পাঠাই।
  আমাদের middleware দুটো ফরম্যাটই নেয় — `Bearer <token>` এবং প্রিফিক্স ছাড়া সরাসরি টোকেন।
- ⭐ নিরাপত্তা নোট: টোকেন localStorage-এ রাখলে XSS-এ চুরি হতে পারে, তাই যেখানে সম্ভব httpOnly cookie
  ভালো; আর secret কখনোই কমিট করা যায় না — env ভেরিয়েবলে থাকে।

**Closing (10s):** "So in EventHive, login issues the token, every protected route verifies it in
one middleware, and the decoded `id` and `role` drive ownership and role checks downstream."

---

## Question 3: SQL Injection & Parameterized Queries

**Hook (10s):** "SQL injection happens when user input becomes part of the SQL text itself,
so an attacker smuggles their own SQL into the query. Parameterized queries make that
structurally impossible."

**Body:**

- ⭐ কেমন হয়: string concatenation দিয়ে `query("SELECT ... WHERE email = '" + email + "'")` লিখলে,
  আক্রমণকারী email ফিল্ডে `' OR '1'='1; DROP TABLE users; --` দিলে সেটা SQL-এর অংশ হয়ে যায়।
  এক কোট দিয়ে স্ট্রিং ব্রেক করে, OR দিয়ে condition সবসময়-সত্য বানায়, সেমিকোলনে নতুন statement
  চালায় — লগইন বাইপাস থেকে পুরো টেবিল মুছে ফেলা পর্যন্ত।
- ⭐ কেন parameterized query এটা আটকায়: `pool.query('SELECT ... WHERE email = $1', [email])` লিখলে
  SQL টেক্সট আর ডেটা **দুই আলাদা চ্যানেলে** যায়। ড্রাইভার টোকেন-বাই-টোকেন আগে পার্স করে ফেলে,
  `$1` প্লেসহোল্ডারের জায়গায় ভ্যালু বসায় এস্কেপড হয়ে — ভ্যালুটা কখনোই কোট বা সেমিকোলন
  "মানে" করতে পারে না, সে সবসময় শুধু ডেটা।
- ⭐ EventHive-এ আমি প্রতিটা query-তে এটা মানি — signup থেকে booking পর্যন্ত সবখানে `$1, $2, ...`।
- মজার চ্যালেঞ্জ ছিল PATCH event: কোন ফিল্ড আপডেট হবে তা রানটাইমে ঠিক হয়, তাই SQL টেক্সট
  ডাইনামিক। সেখানে কলামের নাম আমি **fixed whitelist** থেকে বেছে নিই (টাইটল/প্রাইস ইত্যাদি —
  ইউজারের দেওয়া কী দিয়ে না), শুধু **ভ্যালুগুলো** প্যারামিটার অ্যারেতে বসাই —
  `SET title = $1, price = $2 ... WHERE id = $3`। স্ট্রাকচার সার্ভারের হাতে, ডেটা ডেটাবেজের হাতে।
- ⭐ Defense in depth: parameterized query-র পাশাপাশি Zod ভ্যালিডেশন (টাইপ মিলবে না → 400),
  least-privilege DB user, এবং error response-এ কখনো raw SQL/stack trace না ফেরানো —
  সেগুলো সার্ভারের ভেতরের তথ্য লিক করে।

**Closing (10s):** "So the rule I follow everywhere: SQL structure is code, values are data —
and the two never mix in the same string."

---

## (Backup) Question 2: Role-Based Authorization

- ⭐ দুই লেভেল: authentication (তুমি কে) আর authorization (তুমি কী পারো)। Auth middleware টোকেন
  ভেরিফাই করে `req.user = { id, role }` দেয়; `requireRole('organizer')` গার্ড চেক করে role মিলে কি না —
  না মিললে 403। কিন্তু valid-token-wrong-role 403, invalid token 401 — আলাদা করা জরুরি।
- ⭐ Resource-level: role মিললেও ownership লাগে — PATCH/DELETE event-এ আগে 404 (আছে কি না), তারপর
  `event.organizer_id === req.user.id` না হলে 403। বুকিং-এ উল্টাটাও আছে: organizer নিজের ইভেন্ট
  বুক করতে পারে না (403)।
- "In EventHive, create-event is role-gated by requireRole, and update/delete are
  ownership-gated inside the service — both rely on the id and role that came from the verified JWT, never from the request body."

## (Backup) Question 4: Connection Pooling

- ⭐ Pool = আগে থেকে খোলা N-টা connection-এর ভাণ্ডার। রিকোয়েস্ট এলে pool থেকে একটা ধার করে
  (client.connect()), কাজ শেষে release() করে ফেরত দেয় — খোলা/বন্ধ করার খরচ বাদ।
- ⭐ কেন ভালো: প্রতি রিকোয়েস্টে নতুন TCP + auth handshake (postmaster থেকে fork) — মিলিসেকেন্ড-ডজন
  লাগে; লোড বেশি হলে Postgres-এর connection slot শেষ, সার্ভার ধসে যায়। Pool (আমাদের max 10)
  সেই সীমা রাখে, idle কানেকশন পুনর্ব্যবহার করে, রিসেটের পর ফেইলও করে।
- "Every repository call in EventHive goes through the single shared pg.Pool."

## (Backup) Question 5: Centralized Error Handling

- ⭐ Express-এ 4-প্যারামিটার সিগনেচার `(err, req, res, next)`-ই error middleware চেনায়; সাধারণ
  2-আর্গিউমেন্ট হ্যান্ডলার কখনো এ-র কাছে পৌঁছায় না। এটা app-এর সব্রাউটের **শেষে** বসে।
- ⭐ Sync throw অটো ধরা পড়ে, কিন্তু async ফাংশনের rejected promise Express 5-ও নিজে থেকে ধরে —
  তবু আমি `asyncHandler` wrapper ব্যবহার করি যেন সব async এরর নিশ্চিতভাবে `next(error)`-এ যায়।
- ⭐ হ্যান্ডলারে দুই শাখা: `AppError` (known ব্যবসায়িক ভুল — statusCode আর errors array সহ
  জান বের হয় ইচ্ছা করে ভাবা) বনাম unknown (500 "Internal Server Error", ডিটেইল শুধু সার্ভার লগে —
  stack trace বা raw SQL কখনো রেসপন্সে না)।

# Postman দিয়ে EventHive API পরীক্ষণ — হাতে-কলমে ১০ Endpoint

> এই গাইডের প্রতিটি response উদাহরণ একটি চালু সার্ভার থেকে সরাসরি সংগ্রহ করা —
> আপনার পর্দায় যা দেখবেন, এখানে যা লেখা, দুটো মিলবে। পুরো যাত্রা ৩০–৪০ মিনিট।

**প্রস্তুতি:** টার্মিনাল-১-এ `npm run dev` চালু রাখুন ("listening on port 3001" দেখুন)।
Postman খুলে লগইন ছাড়াই ব্যবহার করা যায় ("Skip and go to the app")।

## প্রতিটি Request-এ ৪টি জায়গায় মান বসে

1. **Method** — GET/POST/PATCH/DELETE (ভুল হলে 404)
2. **URL** — যেমন `http://localhost:3001/api/v1/events`
3. **Headers** — টোকেন লাগলে `Authorization: Bearer <token>` (Bearer-এর পরে স্পেস আবশ্যক)
4. **Body** — ট্যাব থেকে `raw` + `JSON` নির্বাচন করে JSON লিখুন

| # | Endpoint | Method | টোকেন? | সফল Status |
|---|----------|--------|---------|-------------|
| ১ | /auth/signup | POST | না | 201 |
| ২ | /auth/login | POST | না | 200 |
| ৩ | /events | POST | Organizer | 201 |
| ৪ | /events | GET | না | 200 |
| ৫ | /events/:id | GET | না | 200 |
| ৬ | /events/:id | PATCH | Organizer (মালিক) | 200 |
| ৭ | /events/:id | DELETE | Organizer (মালিক) | 200 |
| ৮ | /bookings | POST | Attendee | 201 |
| ৯ | /bookings | GET | যেকোনো ইউজার (নিজের) | 200 |
| ১০ | /bookings/:id/cancel | PATCH | Booking-মালিক | 200 |

---

## ২. সাইনআপ — `POST /auth/signup`

**Body:**
```json
{
  "name": "Sarah Organizer",
  "email": "sarah@ev.com",
  "password": "Passw0rd123",
  "role": "organizer"
}
```

**প্রত্যাশিত: `201`**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Organizer",
    "email": "sarah@ev.com",
    "role": "organizer",
    "created_at": "2026-11-29T06:05:34.254Z",
    "updated_at": "2026-11-29T06:05:34.254Z"
  }
}
```
তারপর attendee: `rahim@ev.com`, role `attendee` → আবার 201, id 2।

**Error পরীক্ষণ:** একই ইমেইল আবার পাঠান → `409` `"Email is already registered"`

## ৩. লগইন — `POST /auth/login`

**Body:** `{"email": "sarah@ev.com", "password": "Passw0rd123"}`

**প্রত্যাশিত: `200`** — `data.token` (লম্বা `eyJ...` স্ট্রিং — **কপি করে "Organizer টোকেন" নামে জমান**), সাথে `data.user`।
Attendee লগইন করে দ্বিতীয় টোকেন জমান।

**Error পরীক্ষণ:** ভুল পাসওয়ার্ড → `401` `"Invalid email or password"`

## ৪. ইভেন্ট তৈরি — `POST /events`

**Headers:** `Authorization: Bearer <Organizer টোকেন>`

**Body:**
```json
{
  "title": "Dhaka Dev Meetup",
  "description": "Backend developers meetup",
  "category": "tech",
  "date": "2026-12-25T18:00:00.000Z",
  "location": "Dhaka",
  "total_seats": 50,
  "price": 1500
}
```

**প্রত্যাশিত: `201`** — লক্ষ্য করুন:
- `available_seats: 50` (নিজে থেকেই = total_seats)
- `price: "1500.00"` (numeric → দুই দশমিকের স্ট্রিং)
- `organizer_id: 1` (টোকেন থেকে স্বয়ংক্রিয়)
- `id: 1` — পরের :id-গুলোতে এটিই বসবে

**Error পরীক্ষণ:** Attendee টোকেন → `403`; টোকেন ছাড়া → `401`

## ৫. লিস্ট — `GET /events` (পাবলিক, টোকেন নেই)

**প্রত্যাশিত: `200`** — `data` array, ভেতরে আপনার ইভেন্ট।
`?search=meetup` জুড়ুন — case-insensitive partial match (`?search=DHAKA`-ও মিলবে)।

## ৬. একটি ইভেন্ট — `GET /events/1` (পাবলিক)

**প্রত্যাশিত: `200`** — পূর্ণ ইভেন্ট object।
ভুল আইডি (`/events/999`) → `404` `"Event not found"`

## ৭. হালনাগাদ — `PATCH /events/1`

**Headers:** Organizer টোকেন। **Body:** `{"title": "Dhaka Dev Meetup v2"}`

**প্রত্যাশিত: `200`** — শুধু title বদলেছে, বাকি সব ফিল্ড অপরিবর্তিত — এটাই PATCH-এর আংশিকতার প্রমাণ।

## ৮. বুকিং — `POST /bookings`

**Headers:** `Authorization: Bearer <Attendee টোকেন>`

**Body:** `{"event_id": 1, "tickets_booked": 2}`

**প্রত্যাশিত: `201`** —
```json
{
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed"
  }
}
```
- `total_price` সার্ভার নিজেই হিসাব করে (2 × 1500)
- এখন `GET /events/1` দিলে `available_seats: 48` — ২টি কাটা গেছে

**Error পরীক্ষণ:** সিটের বেশি টিকিট (60) → `400` `"Insufficient available seats for this event"`; Organizer নিজের ইভেন্ট বুক → `403` `"Organizers cannot book tickets for their own events"`

## ৯. আমার বুকিং — `GET /bookings`

**Headers:** Attendee টোকেন। **প্রত্যাশিত: `200`** — নিজের বুকিং + প্রতিটির সাথে ইভেন্টের title/date/location। Organizer টোকেন দিলে খালি array (নিজে-নিজে-দেখা নিয়ম)।

## ১০. বাতিল — `PATCH /bookings/1/cancel`

**Headers:** Attendee টোকেন। **Body নেই।**

**প্রত্যাশিত: `200`** — `status: "cancelled"`। এবার **সিট-ফেরত প্রমাণ:** `GET /events/1` → `available_seats: 50` আবার!

**Error পরীক্ষণ:** আবার cancel → `409` `"Booking is already cancelled"`

## ১১. মুছে ফেলা — `DELETE /events/1` (কৌশলের সাথে)

1. Attendee দিয়ে আবার বুক করুন (booking id 2) → এখন `available_seats: 49`
2. Organizer দিয়ে DELETE → **`400`** `"Event cannot be deleted because it has confirmed bookings"`
3. Attendee দিয়ে `PATCH /bookings/2/cancel` → `200`
4. আবার DELETE → **`200`** `"Event deleted successfully"`
5. `GET /events` → খালি array; `GET /events/1` → `404`

ইভেন্ট মুছলে তার বুকিংগুলো `ON DELETE CASCADE`-এ একসাথে মুছে যায়।

---

## Error ম্যাট্রিক্স — এক নজরে

| পরিস্থিতি | Code | Message |
|---|---|---|
| টোকেন ছাড়া সুরক্ষিত route | 401 | Authentication token is required |
| ভুল/মেয়াদোত্তীর্ণ টোকেন | 401 | Invalid or expired authentication token |
| ভুল ইমেইল/পাসওয়ার্ড | 401 | Invalid email or password |
| ডুপ্লিকেট ইমেইল | 409 | Email is already registered |
| Attendee ইভেন্ট বানাতে | 403 | You do not have permission... |
| অন্য organizer-এর ইভেন্ট ছুঁয়ে | 403 | You are not allowed to update/delete this event |
| Organizer নিজের ইভেন্ট বুক | 403 | Organizers cannot book tickets for their own events |
| অন্যের বুকিং বাতিল | 403 | You are not allowed to cancel this booking |
| ভুল আইডি | 404 | Event/Booking not found |
| সিটের বেশি টিকিট | 400 | Insufficient available seats... |
| Confirmed বুকিং-সহ DELETE | 400 | Event cannot be deleted... |
| দ্বিতীয়বার বাতিল | 409 | Booking is already cancelled |

## শেষ চেকলিস্ট

- [x] দুটি সাইনআপ 201, ডুপ্লিকেটে 409
- [x] দুটি লগইন 200, দুটি টোকেন কপি, ভুল পাসওয়ার্ডে 401
- [x] ইভেন্ট 201 — available_seats = total_seats, price দুই দশমিক
- [x] লিস্ট/একক 200 টোকেন ছাড়াই, সার্চ কাজ করে
- [x] PATCH-এ শুধু title বদলে, বাকি অক্ষত
- [x] বুকিং 201 — total_price = tickets × price, সিট কমেছে
- [x] বাতিলে 200 — সিট ফিরে এসেছে, দ্বিতীয়বার 409
- [x] Confirmed বুকিং-সহ DELETE 400 → বাতিল → DELETE 200 → GET 404
- [x] প্রতিটি সুরক্ষিত endpoint টোকেন ছাড়া 401
- [x] `npm test` → 69/69 পাস

**এই ১০ endpoint + ১৪ error-কোড নিজ চোখে দেখার পরে আপনি কোনো কোডবেস পড়েননি — পুরো সিস্টেম চালিয়ে দেখেছেন।**

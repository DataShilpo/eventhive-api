#!/usr/bin/env bash
# EventHive — হাতে-করা smoke test (local বা deployed, দুটোই চলবে)
# ব্যবহার: BASE_URL=https://eventhive-api.onrender.com ./curl-test-commands.sh
# অথবা ডিফল্ট localhost: BASE_URL=http://127.0.0.1:3001 ./curl-test-commands.sh

set -euo pipefail
BASE_URL="${BASE_URL:-http://127.0.0.1:3001}"
API="$BASE_URL/api/v1"
STAMP="$(date +%s)"
JQ="python3 -m json.tool"

echo "== 0. Health =="
curl -s "$BASE_URL/api/health" | $JQ

echo "== 1. Signup organizer =="
curl -s -X POST "$API/auth/signup" -H 'Content-Type: application/json' \
  -d "{\"name\":\"Sarah Connor\",\"email\":\"sarah$STAMP@eventhive.com\",\"password\":\"securePassword123\",\"role\":\"organizer\"}" | $JQ

echo "== 2. Login organizer =="
TOKEN="$(curl -s -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"sarah$STAMP@eventhive.com\",\"password\":\"securePassword123\"}" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"]["token"])')"
echo "token: ${TOKEN:0:25}..."

echo "== 3. Create event =="
FUTURE="$(python3 -c 'import datetime; print((datetime.datetime.utcnow()+datetime.timedelta(days=15)).strftime("%Y-%m-%dT%H:%M:%S.000Z"))')"
EVENT_ID="$(curl -s -X POST "$API/events" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"title\":\"TypeScript Advanced Architecture\",\"description\":\"Deep dive into enterprise TS patterns.\",\"category\":\"tech\",\"date\":\"$FUTURE\",\"location\":\"Dhaka Tech Hub\",\"total_seats\":50,\"price\":1500}" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"]["id"])')"
echo "event id: $EVENT_ID"

echo "== 4. List events (public) =="
curl -s "$API/events" | $JQ | head -25

echo "== 4b. Search =="
curl -s "$API/events?search=typescript" | python3 -c 'import json,sys; d=json.load(sys.stdin); print([e["title"] for e in d["data"]])'

echo "== 5. Get single event =="
curl -s "$API/events/$EVENT_ID" | $JQ

echo "== 6. Update event =="
curl -s -X PATCH "$API/events/$EVENT_ID" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"TypeScript Masterclass","total_seats":60}' | $JQ

echo "== 8. Book tickets (as a fresh attendee) =="
SIGNUP="$(curl -s -X POST "$API/auth/signup" -H 'Content-Type: application/json' \
  -d "{\"name\":\"John Doe\",\"email\":\"john$STAMP@eventhive.com\",\"password\":\"johnPassword123\"}")"
ATT_TOKEN="$(curl -s -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"john$STAMP@eventhive.com\",\"password\":\"johnPassword123\"}" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"]["token"])')"
BOOKING_ID="$(curl -s -X POST "$API/bookings" -H "Authorization: Bearer $ATT_TOKEN" -H 'Content-Type: application/json' \
  -d "{\"event_id\":$EVENT_ID,\"tickets_booked\":2}" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"]["id"])')"
echo "booking id: $BOOKING_ID"

echo "== 9. My bookings =="
curl -s "$API/bookings" -H "Authorization: Bearer $ATT_TOKEN" | $JQ

echo "== 10. Cancel booking =="
curl -s -X PATCH "$API/bookings/$BOOKING_ID/cancel" -H "Authorization: Bearer $ATT_TOKEN" | $JQ

echo "== Error demos =="
echo "-- no token (expect 401):"
curl -s -o /dev/null -w "%{http_code}\n" -X POST "$API/events" -H 'Content-Type: application/json' -d '{}'
echo "-- duplicate email (expect 409):"
curl -s -o /dev/null -w "%{http_code}\n" -X POST "$API/auth/signup" -H 'Content-Type: application/json' \
  -d "{\"name\":\"Dup\",\"email\":\"sarah$STAMP@eventhive.com\",\"password\":\"x1234567\"}"
echo "-- wrong password (expect 401):"
curl -s -o /dev/null -w "%{http_code}\n" -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"sarah$STAMP@eventhive.com\",\"password\":\"WRONG\"}"
echo "-- bad id (expect 400):"
curl -s -o /dev/null -w "%{http_code}\n" "$API/events/abc"
echo "-- missing event (expect 404):"
curl -s -o /dev/null -w "%{http_code}\n" "$API/events/999999"
echo "-- delete with confirmed bookings blocked (expect 400 after re-booking):"
B2="$(curl -s -X POST "$API/bookings" -H "Authorization: Bearer $ATT_TOKEN" -H 'Content-Type: application/json' \
  -d "{\"event_id\":$EVENT_ID,\"tickets_booked\":1}" | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"]["id"])')"
curl -s -o /dev/null -w "%{http_code}\n" -X DELETE "$API/events/$EVENT_ID" -H "Authorization: Bearer $TOKEN"
curl -s -X PATCH "$API/bookings/$B2/cancel" -H "Authorization: Bearer $ATT_TOKEN" > /dev/null
echo "-- delete after cancel (expect 200):"
curl -s -X DELETE "$API/events/$EVENT_ID" -H "Authorization: Bearer $TOKEN" | $JQ

echo
echo "সব স্টেপ শেষ — প্রতিটা রেসপন্স উপরের স্পেসিফিকেশন মিলিয়ে দেখে নাও।"

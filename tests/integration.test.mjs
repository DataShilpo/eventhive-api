
const BASE = process.env.TEST_BASE || 'http://127.0.0.1:3001/api/v1';

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, extra = '') {
  if (condition) {
    passed++;
    console.log(`  ok ${name}`);
  } else {
    failed++;
    failures.push(`${name} ${extra}`);
    console.log(`  FAIL ${name} ${extra}`);
  }
}

async function call(method, path, { body, token, rawToken } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (rawToken) headers.Authorization = rawToken;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json };
}

async function main() {
  const now = new Date();
  const future = (days) => new Date(now.getTime() + days * 86400000).toISOString();
  const past = new Date(now.getTime() - 5 * 86400000).toISOString();
  const stamp = Date.now();

  console.log('--- 1. POST /auth/signup ---');
  const organizer = await call('POST', '/auth/signup', {
    body: { name: 'Sarah Connor', email: `sarah${stamp}@eventhive.com`, password: 'securePassword123', role: 'organizer' },
  });
  check('signup returns 201', organizer.status === 201, `got ${organizer.status}`);
  check('signup message', organizer.json?.message === 'User registered successfully');
  check('signup data fields', organizer.json?.data?.id !== undefined && organizer.json.data.role === 'organizer');
  check('password not exposed', !JSON.stringify(organizer.json).includes('securePassword123'));
  check('timestamps ISO', String(organizer.json?.data?.created_at).endsWith('Z'));

  const attendee = await call('POST', '/auth/signup', {
    body: { name: 'John Doe', email: `john${stamp}@eventhive.com`, password: 'johnPassword123' },
  });
  check('default role attendee', attendee.json?.data?.role === 'attendee', attendee.json?.data?.role);

  const dupEmail = await call('POST', '/auth/signup', {
    body: { name: 'Dup', email: `sarah${stamp}@eventhive.com`, password: 'x1234567' },
  });
  check('duplicate email 409', dupEmail.status === 409, `got ${dupEmail.status}`);

  const badRole = await call('POST', '/auth/signup', {
    body: { name: 'X', email: `x${stamp}@x.com`, password: 'x1234567', role: 'admin' },
  });
  check('invalid role 400', badRole.status === 400, `got ${badRole.status}`);
  check('validation envelope', badRole.json?.success === false && Array.isArray(badRole.json?.errors));

  console.log('--- 2. POST /auth/login ---');
  const loginOrganizer = await call('POST', '/auth/login', {
    body: { email: `sarah${stamp}@eventhive.com`, password: 'securePassword123' },
  });
  check('login 200', loginOrganizer.status === 200);
  check('login token present', typeof loginOrganizer.json?.data?.token === 'string');
  check('login user shape', loginOrganizer.json?.data?.user?.role === 'organizer');
  const organizerToken = loginOrganizer.json.data.token;

  const loginAttendee = await call('POST', '/auth/login', {
    body: { email: `john${stamp}@eventhive.com`, password: 'johnPassword123' },
  });
  const attendeeToken = loginAttendee.json.data.token;

  const wrongPass = await call('POST', '/auth/login', {
    body: { email: `sarah${stamp}@eventhive.com`, password: 'wrongPassword' },
  });
  check('wrong password 401', wrongPass.status === 401);
  const unknownEmail = await call('POST', '/auth/login', {
    body: { email: `ghost${stamp}@eventhive.com`, password: 'whatever1' },
  });
  check('unknown email 401 same message', unknownEmail.status === 401 && unknownEmail.json?.message === wrongPass.json?.message);

  console.log('--- 3. POST /events (organizer only) ---');
  const eventRes = await call('POST', '/events', {
    token: organizerToken,
    body: {
      title: 'TypeScript Advanced Architecture',
      description: 'Deep dive into enterprise TS patterns and modular design.',
      category: 'tech',
      date: future(12),
      location: 'Dhaka Tech Hub',
      total_seats: 50,
      price: 1500.0,
    },
  });
  check('create event 201', eventRes.status === 201, `got ${eventRes.status}`);
  check('available_seats = total_seats', eventRes.json?.data?.available_seats === 50);
  check('price 2-decimal string', eventRes.json?.data?.price === '1500.00', eventRes.json?.data?.price);
  check('organizer_id from token', eventRes.json?.data?.organizer_id === organizer.json.data.id);
  const eventId = eventRes.json.data.id;

  const attendeeCreate = await call('POST', '/events', {
    token: attendeeToken,
    body: { title: 'x', description: 'x', category: 'x', date: future(1), location: 'x', total_seats: 1, price: 0 },
  });
  check('attendee create 403', attendeeCreate.status === 403, `got ${attendeeCreate.status}`);

  const noAuth = await call('POST', '/events', {
    body: { title: 'x', description: 'x', category: 'x', date: future(1), location: 'x', total_seats: 1, price: 0 },
  });
  check('missing token 401', noAuth.status === 401);

  const badEvent = await call('POST', '/events', {
    token: organizerToken,
    body: { title: 'x', description: 'x', category: 'x', date: future(1), location: 'x', total_seats: 0, price: 5 },
  });
  check('total_seats=0 rejected 400', badEvent.status === 400);

  console.log('--- 4. GET /events + search ---');
  await call('POST', '/events', {
    token: organizerToken,
    body: {
      title: 'Rooftop Music Night', description: 'Live acoustic sets under the stars.',
      category: 'music', date: future(20), location: 'Dhaka Rooftop', total_seats: 80, price: 700.5,
    },
  });
  const all = await call('GET', '/events');
  check('list 200', all.status === 200);
  check('list newest first', all.json.data.length >= 2 && all.json.data[0].title === 'Rooftop Music Night', all.json?.data?.map?.((e) => e.title)?.join(','));

  const search = await call('GET', '/events?search=typescript');
  check('search matches TS title', search.status === 200 && search.json.data.some((e) => e.title.includes('TypeScript')));
  const searchDesc = await call('GET', '/events?search=acoustic');
  check('search matches description ILIKE', searchDesc.json.data.some((e) => e.title.includes('Music')));
  const searchNone = await call('GET', '/events?search=zzzznothing');
  check('empty search result 200 []', searchNone.status === 200 && searchNone.json.data.length === 0);

  console.log('--- 5. GET /events/:id ---');
  const single = await call('GET', `/events/${eventId}`);
  check('single event 200', single.status === 200);
  check('organizer object nested', single.json?.data?.organizer?.email === `sarah${stamp}@eventhive.com`, JSON.stringify(single.json?.data?.organizer));
  const notFound = await call('GET', '/events/999999');
  check('missing event 404', notFound.status === 404);
  const badId = await call('GET', '/events/abc');
  check('non-numeric id 400', badId.status === 400, `got ${badId.status}`);

  console.log('--- 6. PATCH /events/:id ---');
  const upd = await call('PATCH', `/events/${eventId}`, {
    token: organizerToken,
    body: { title: 'TypeScript Masterclass', total_seats: 60 },
  });
  check('update 200', upd.status === 200, `got ${upd.status}`);
  check('title changed', upd.json?.data?.title === 'TypeScript Masterclass');
  check('seat recalc 60-0=60', upd.json?.data?.available_seats === 60 && upd.json?.data?.total_seats === 60);
  check('updated_at refreshed', upd.json?.data?.updated_at >= upd.json?.data?.created_at);

  const updOther = await call('PATCH', `/events/${eventId}`, {
    token: attendeeToken,
    body: { title: 'hacked' },
  });
  check('non-owner update 403', updOther.status === 403);
  const updMissing = await call('PATCH', '/events/999999', {
    token: organizerToken,
    body: { title: 'x' },
  });
  check('update missing 404', updMissing.status === 404);
  const updEmpty = await call('PATCH', `/events/${eventId}`, {
    token: organizerToken,
    body: {},
  });
  check('empty body 400', updEmpty.status === 400, `got ${updEmpty.status}`);

  // book 10 tickets as attendee, then reduce total_seats below sold
  console.log('--- 8. POST /bookings (booking flow) ---');
  const booking = await call('POST', '/bookings', {
    token: attendeeToken,
    body: { event_id: eventId, tickets_booked: 10 },
  });
  check('booking 201', booking.status === 201, `got ${booking.status}`);
  check('total_price = 10 * 1500 = 15000.00', booking.json?.data?.total_price === '15000.00', booking.json?.data?.total_price);
  check('status confirmed', booking.json?.data?.status === 'confirmed');
  const bookingId = booking.json.data.id;

  const afterBook = await call('GET', `/events/${eventId}`);
  check('seats decremented 60-10=50', afterBook.json.data.available_seats === 50);

  const ownEvent = await call('POST', '/bookings', {
    token: organizerToken,
    body: { event_id: eventId, tickets_booked: 1 },
  });
  check('own event 403', ownEvent.status === 403);

  const tooMany = await call('POST', '/bookings', {
    token: attendeeToken,
    body: { event_id: eventId, tickets_booked: 51 },
  });
  check('insufficient seats 400', tooMany.status === 400);
  check('sold-out message', /insufficient/i.test(tooMany.json?.message ?? ''));

  const missingEvent = await call('POST', '/bookings', {
    token: attendeeToken,
    body: { event_id: 999999, tickets_booked: 1 },
  });
  check('booking missing event 404', missingEvent.status === 404);

  console.log('--- past-event booking/cancel fixtures ---');
  const pastEvent = await call('POST', '/events', {
    token: organizerToken,
    body: { title: 'Past Hackathon', description: 'Already happened.', category: 'tech', date: past, location: 'Dhaka', total_seats: 10, price: 100 },
  });
  const pastBooking = await call('POST', '/bookings', {
    token: attendeeToken,
    body: { event_id: pastEvent.json.data.id, tickets_booked: 1 },
  });
  check('past event booking 400', pastBooking.status === 400, `got ${pastBooking.status}`);

  console.log('--- seat adjustment vs sold ---');
  const belowSold = await call('PATCH', `/events/${eventId}`, {
    token: organizerToken,
    body: { total_seats: 5 },
  });
  check('total_seats < sold rejected 400', belowSold.status === 400);

  const raise = await call('PATCH', `/events/${eventId}`, {
    token: organizerToken,
    body: { total_seats: 70 },
  });
  check('raise seats 70-10=60 available', raise.status === 200 && raise.json.data.available_seats === 60, `got ${raise.status} ${raise.json?.data?.available_seats}`);

  console.log('--- 9. GET /bookings ---');
  const myBookings = await call('GET', '/bookings', { token: attendeeToken });
  check('bookings list 200', myBookings.status === 200);
  check('nested event object', myBookings.json?.data?.[0]?.event?.title === 'TypeScript Masterclass', JSON.stringify(myBookings.json?.data?.[0]));
  check('booking fields', myBookings.json?.data?.[0]?.tickets_booked === 10 && myBookings.json?.data?.[0]?.total_price === '15000.00');
  const noAuthBookings = await call('GET', '/bookings');
  check('bookings without token 401', noAuthBookings.status === 401);

  console.log('--- 10. PATCH /bookings/:id/cancel ---');
  const cancel = await call('PATCH', `/bookings/${bookingId}/cancel`, { token: attendeeToken });
  check('cancel 200', cancel.status === 200, `got ${cancel.status}`);
  check('status cancelled', cancel.json?.data?.status === 'cancelled');

  const afterCancel = await call('GET', `/events/${eventId}`);
  check('seats returned 60+10=70', afterCancel.json.data.available_seats === 70, afterCancel.json?.data?.available_seats);

  const cancelAgain = await call('PATCH', `/bookings/${bookingId}/cancel`, { token: attendeeToken });
  check('double cancel 409', cancelAgain.status === 409);

  const cancelOther = await call('PATCH', `/bookings/${bookingId}/cancel`, { token: organizerToken });
  check('foreign booking 403', cancelOther.status === 403);

  const cancelMissing = await call('PATCH', '/bookings/999999/cancel', { token: attendeeToken });
  check('cancel missing 404', cancelMissing.status === 404);

  console.log('--- raw token (no Bearer prefix) ---');
  const rawHeader = await call('POST', '/events', {
    rawToken: organizerToken,
    body: { title: 'Raw Token Event', description: 'd', category: 'tech', date: future(30), location: 'l', total_seats: 5, price: 10 },
  });
  check('raw Authorization accepted', rawHeader.status === 201, `got ${rawHeader.status}`);

  console.log('--- 7. DELETE /events/:id ---');
  // eventId's booking was already cancelled above -> deletion is allowed there.
  // Use a fresh event with a live confirmed booking to verify the block rule.
  const deleteTarget = await call('POST', '/events', {
    token: organizerToken,
    body: { title: 'Delete Guard Event', description: 'd', category: 'tech', date: future(40), location: 'l', total_seats: 9, price: 9 },
  });
  const deleteTargetId = deleteTarget.json.data.id;
  await call('POST', '/bookings', {
    token: attendeeToken,
    body: { event_id: deleteTargetId, tickets_booked: 2 },
  });
  const delBlocked = await call('DELETE', `/events/${deleteTargetId}`, { token: organizerToken });
  check('delete with confirmed bookings 400', delBlocked.status === 400, `got ${delBlocked.status}`);
  check('blocked message mentions bookings', /confirmed bookings/i.test(delBlocked.json?.message ?? ''));

  const delOther = await call('DELETE', `/events/${deleteTargetId}`, { token: attendeeToken });
  check('delete by non-owner 403', delOther.status === 403, `got ${delOther.status}`);
  const delMissing = await call('DELETE', '/events/999999', { token: organizerToken });
  check('delete missing 404', delMissing.status === 404);

  // cancelled-only bookings cascade-delete with the event
  const eventIdDelete = await call('DELETE', `/events/${eventId}`, { token: organizerToken });
  check('delete event with only cancelled bookings 200', eventIdDelete.status === 200 && eventIdDelete.json.data === null);
  const eventIdGone = await call('GET', `/events/${eventId}`);
  check('previously booked event now 404', eventIdGone.status === 404);

  // cascade: cancelled booking remains -> allowed to delete its event
  const rawEventId = rawHeader.json.data.id;
  const bookRaw = await call('POST', '/bookings', {
    token: attendeeToken,
    body: { event_id: rawEventId, tickets_booked: 2 },
  });
  const delBlocked2 = await call('DELETE', `/events/${rawEventId}`, { token: organizerToken });
  check('confirmed booking blocks delete 400', delBlocked2.status === 400);
  await call('PATCH', `/bookings/${bookRaw.json.data.id}/cancel`, { token: attendeeToken });
  const delAfterCancel = await call('DELETE', `/events/${rawEventId}`, { token: organizerToken });
  check('delete after cancel 200 data:null', delAfterCancel.status === 200 && delAfterCancel.json.data === null);

  const goneEvent = await call('GET', `/events/${rawEventId}`);
  check('deleted event 404', goneEvent.status === 404);
  const cancelledBookingGone = await call('GET', '/bookings', { token: attendeeToken });
  check('cancelled booking cascade-removed', !cancelledBookingGone.json.data.some((b) => b.event.id === rawEventId));

  console.log('\n==============================');
  console.log(`RESULT: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.log('FAILURES:');
    failures.forEach((f) => console.log(' -', f));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('TEST RUNNER ERROR:', err);
  process.exit(1);
});

import type { PoolClient } from 'pg';
import { withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import type { BookingRow, Role } from '../../types/index.js';
import { insertBooking, listUserBookings } from './booking.repository.js';
import type { CreateBookingInput } from './booking.validation.js';

const BOOKING_COLUMNS = `id, event_id, attendee_id, tickets_booked, total_price,
  status, created_at, updated_at`;

interface EventSnapshot {
  id: number;
  title: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
}

async function lockEvent(client: PoolClient, eventId: number): Promise<EventSnapshot | null> {
  const result = await client.query<EventSnapshot>(
    `SELECT id, title, date, location, total_seats, available_seats, price, organizer_id
     FROM events WHERE id = $1 FOR UPDATE`,
    [eventId],
  );
  return result.rows[0] ?? null;
}

/**
 * Business rules for POST /api/v1/bookings:
 *  1. 404 when the event does not exist
 *  2. 403 when the event's organizer_id equals req.user.id (own event)
 *  3. 400 when the event date has already passed
 *  4. 400 when available_seats < tickets_booked (sold out / insufficient)
 *  5. total_price = event.price * tickets_booked
 *  6. decrement available_seats and insert a confirmed booking (single transaction)
 */
export async function bookEventTickets(
  input: CreateBookingInput,
  caller: { id: number; role: Role },
): Promise<BookingRow> {
  return withTransaction(async (client: PoolClient) => {
    const event = await lockEvent(client, input.event_id);
    if (!event) {
      throw new AppError(404, 'Event not found');
    }

    if (event.organizer_id === caller.id) {
      throw new AppError(403, 'Organizers cannot book tickets for their own events');
    }

    if (event.date.getTime() <= Date.now()) {
      throw new AppError(400, 'This event has already taken place');
    }

    if (event.available_seats < input.tickets_booked) {
      throw new AppError(400, 'Insufficient available seats for this event');
    }

    const total = Number.parseFloat(event.price) * input.tickets_booked;
    const totalPrice = total.toFixed(2);

    const updated = await client.query<{ available_seats: number }>(
      `UPDATE events
       SET available_seats = available_seats - $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING available_seats`,
      [input.tickets_booked, event.id],
    );
    if (!updated.rows[0]) {
      throw new AppError(404, 'Event not found');
    }

    return insertBooking(client, {
      eventId: event.id,
      attendeeId: caller.id,
      ticketsBooked: input.tickets_booked,
      totalPrice,
    });
  });
}

export interface UserBookings {
  booking: BookingRow;
  event: { id: number; title: string; date: Date; location: string };
}

export async function getUserBookings(userId: number): Promise<UserBookings[]> {
  return listUserBookings(userId);
}

/**
 * Business rules for PATCH /api/v1/bookings/:id/cancel:
 *  1. 404 when the booking does not exist; 403 when it belongs to someone else
 *  2. 409 when already cancelled
 *  3. 400 when the event date has already passed
 *  4. status -> cancelled and tickets returned to available_seats
 */
export async function cancelBooking(
  bookingId: number,
  caller: { id: number; role: Role },
): Promise<BookingRow> {
  return withTransaction(async (client: PoolClient) => {
    const locked = await client.query<BookingRow>(
      `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`,
      [bookingId],
    );
    const booking = locked.rows[0];
    if (!booking) {
      throw new AppError(404, 'Booking not found');
    }
    if (booking.attendee_id !== caller.id) {
      throw new AppError(403, 'You are not allowed to cancel this booking');
    }
    if (booking.status === 'cancelled') {
      throw new AppError(409, 'Booking is already cancelled');
    }

    const eventResult = await client.query<{ date: Date }>(
      `SELECT date FROM events WHERE id = $1`,
      [booking.event_id],
    );
    const eventDate = eventResult.rows[0]?.date;
    if (!eventDate) {
      throw new AppError(404, 'Event not found');
    }
    if (eventDate.getTime() <= Date.now()) {
      throw new AppError(400, 'A booking cannot be cancelled after the event has started');
    }

    await client.query(
      `UPDATE events
       SET available_seats = available_seats + $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [booking.tickets_booked, booking.event_id],
    );

    const cancelled = await client.query<BookingRow>(
      `UPDATE bookings
       SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING ${BOOKING_COLUMNS}`,
      [bookingId],
    );
    return cancelled.rows[0];
  });
}

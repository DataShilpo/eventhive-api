import type { PoolClient } from 'pg';
import { query } from '../../config/db.js';
import type { BookingRow } from '../../types/index.js';

const BOOKING_COLUMNS = `id, event_id, attendee_id, tickets_booked, total_price,
  status, created_at, updated_at`;

export interface BookingWithEvent {
  booking: BookingRow;
  event: { id: number; title: string; date: Date; location: string };
}

export async function findBookingById(id: number): Promise<BookingRow | null> {
  const result = await query<BookingRow>(
    `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1 LIMIT 1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function insertBooking(
  client: PoolClient,
  input: {
    eventId: number;
    attendeeId: number;
    ticketsBooked: number;
    totalPrice: string;
  },
): Promise<BookingRow> {
  const result = await client.query<BookingRow>(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
     VALUES ($1, $2, $3, $4, 'confirmed')
     RETURNING ${BOOKING_COLUMNS}`,
    [input.eventId, input.attendeeId, input.ticketsBooked, input.totalPrice],
  );
  return result.rows[0];
}

/** Booking + nested event object for a user, newest first. */
export async function listUserBookings(userId: number): Promise<BookingWithEvent[]> {
  const result = await query<
    BookingRow & {
      event_title: string;
      event_date: Date;
      event_location: string;
    }
  >(
    `SELECT b.id, b.event_id, b.attendee_id, b.tickets_booked, b.total_price,
            b.status, b.created_at, b.updated_at,
            e.title AS event_title, e.date AS event_date, e.location AS event_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC`,
    [userId],
  );
  return result.rows.map((row: BookingRow & {
    event_title: string;
    event_date: Date;
    event_location: string;
  }): BookingWithEvent => ({
    booking: {
      id: row.id,
      event_id: row.event_id,
      attendee_id: row.attendee_id,
      tickets_booked: row.tickets_booked,
      total_price: row.total_price,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
    },
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
  }));
}

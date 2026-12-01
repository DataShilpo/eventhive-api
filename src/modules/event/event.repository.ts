import type { PoolClient } from 'pg';
import { query } from '../../config/db.js';
import type { EventRow, OrganizerRow } from '../../types/index.js';
import type { CreateEventInput, UpdateEventInput } from './event.validation.js';

const SELECT_COLUMNS = `id, title, description, category, date, location,
  total_seats, available_seats, price, organizer_id, created_at, updated_at`;

export async function insertEvent(
  input: CreateEventInput & { organizer_id: number },
): Promise<EventRow> {
  const result = await query<EventRow>(
    `INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${SELECT_COLUMNS}`,
    [
      input.title,
      input.description,
      input.category,
      input.date,
      input.location,
      input.total_seats,
      input.price.toFixed(2),
      input.organizer_id,
    ],
  );
  return result.rows[0];
}

export async function findEventById(id: number): Promise<EventRow | null> {
  const result = await query<EventRow>(
    `SELECT ${SELECT_COLUMNS} FROM events WHERE id = $1 LIMIT 1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function listEvents(search?: string): Promise<EventRow[]> {
  if (search && search.length > 0) {
    const pattern = `%${search}%`;
    const result = await query<EventRow>(
      `SELECT ${SELECT_COLUMNS} FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC`,
      [pattern],
    );
    return result.rows;
  }
  const result = await query<EventRow>(
    `SELECT ${SELECT_COLUMNS} FROM events ORDER BY created_at DESC`,
  );
  return result.rows;
}

export async function findOrganizer(
  organizerId: number,
): Promise<OrganizerRow | null> {
  const result = await query<OrganizerRow>(
    `SELECT id, name, email FROM users WHERE id = $1 LIMIT 1`,
    [organizerId],
  );
  return result.rows[0] ?? null;
}

/**
 * Dynamically builds "col = $n" pairs from the provided fields only.
 * Column names come from a fixed whitelist (never from user input) and every
 * value stays parameterized, so this is SQL-injection safe.
 */
export function buildUpdateSet(fields: UpdateEventInput): {
  setClauses: string[];
  values: unknown[];
} {
  const columns: Array<[string, unknown]> = [];
  if (fields.title !== undefined) columns.push(['title', fields.title]);
  if (fields.description !== undefined) columns.push(['description', fields.description]);
  if (fields.category !== undefined) columns.push(['category', fields.category]);
  if (fields.date !== undefined) columns.push(['date', fields.date]);
  if (fields.location !== undefined) columns.push(['location', fields.location]);
  if (fields.total_seats !== undefined) columns.push(['total_seats', fields.total_seats]);
  if (fields.price !== undefined) columns.push(['price', fields.price.toFixed(2)]);

  const setClauses = columns.map((column, index) => `${column[0]} = $${index + 1}`);
  return { setClauses, values: columns.map((column) => column[1]) };
}

export async function updateEventRow(
  id: number,
  setClauses: string[],
  values: unknown[],
): Promise<EventRow> {
  
  const paramOffset = values.length;
  const sql = `UPDATE events SET ${setClauses.join(', ')},
    updated_at = CURRENT_TIMESTAMP
    WHERE id = $${paramOffset + 1}
    RETURNING ${SELECT_COLUMNS}`;
  const result = await query<EventRow>(sql, [...values, id]);
  return result.rows[0];
}

export async function sumConfirmedTickets(client: PoolClient, eventId: number): Promise<number> {
  const result = await client.query<{ sold: string | null }>(
    `SELECT COALESCE(SUM(tickets_booked), 0) AS sold
     FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  return Number(result.rows[0]?.sold ?? 0);
}

export async function countConfirmedBookings(eventId: number): Promise<number> {
  const result = await query<{ count: string }>(
    `SELECT COUNT(*) AS count FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  return Number(result.rows[0]?.count ?? 0);
}

export async function deleteEventRow(id: number): Promise<void> {
  await query(`DELETE FROM events WHERE id = $1`, [id]);
}

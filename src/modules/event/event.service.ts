import type { PoolClient } from 'pg';
import { withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import type { EventRow, OrganizerRow, Role } from '../../types/index.js';
import {
  buildUpdateSet,
  countConfirmedBookings,
  deleteEventRow,
  findEventById,
  findOrganizer,
  insertEvent,
  listEvents,
  sumConfirmedTickets,
} from './event.repository.js';
import type { CreateEventInput, UpdateEventInput } from './event.validation.js';

const RETURNING = `id, title, description, category, date, location, total_seats,
  available_seats, price, organizer_id, created_at, updated_at`;

export async function createEvent(
  input: CreateEventInput,
  organizerId: number,
): Promise<EventRow> {
  return insertEvent({ ...input, organizer_id: organizerId });
}

export async function getEvents(search?: string): Promise<EventRow[]> {
  return listEvents(search);
}

export interface EventWithOrganizer {
  event: EventRow;
  organizer: OrganizerRow | null;
}

export async function getEventById(
  eventId: number,
): Promise<EventWithOrganizer | null> {
  const event = await findEventById(eventId);
  if (!event) return null;
  const organizer = await findOrganizer(event.organizer_id);
  return { event, organizer };
}

/**
 * Business rules for PATCH /api/v1/events/:id:
 *  - 404 when the event does not exist
 *  - 403 when the caller is not the organizer who created the event
 *  - when total_seats is provided: available_seats = new_total_seats - sold
 *    (400 when the new total is lower than tickets already sold)
 *  - only provided fields change; every value stays parameterized ($1, $2, ...)
 */
export async function updateEvent(
  eventId: number,
  caller: { id: number; role: Role },
  fields: UpdateEventInput,
): Promise<EventRow> {
  return withTransaction(async (client: PoolClient) => {
    // Lock the row so a concurrent booking cannot slip between our reads.
    const locked = await client.query<EventRow>(
      `SELECT ${RETURNING} FROM events WHERE id = $1 FOR UPDATE`,
      [eventId],
    );
    const event = locked.rows[0];
    if (!event) {
      throw new AppError(404, 'Event not found');
    }
    if (event.organizer_id !== caller.id) {
      throw new AppError(403, 'You are not allowed to update this event');
    }

    const { setClauses, values } = buildUpdateSet(fields);

    if (fields.total_seats !== undefined) {
      const sold = await sumConfirmedTickets(client, event.id);
      const newAvailable = fields.total_seats - sold;
      if (newAvailable < 0) {
        throw new AppError(
          400,
          'total_seats cannot be lower than the tickets already sold for this event',
        );
      }
      setClauses.push(`available_seats = $${values.length + 1}`);
      values.push(newAvailable);
    }

    const sql = `UPDATE events SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = $${values.length + 1}
      RETURNING ${RETURNING}`;
    const result = await client.query<EventRow>(sql, [...values, eventId]);
    return result.rows[0];
  });
}

/**
 * Business rules for DELETE /api/v1/events/:id:
 *  - 404 when the event does not exist
 *  - 403 when the caller is not the owner
 *  - 400 when any booking with status 'confirmed' exists (history preserved)
 *  - cancelled bookings cascade-delete together with the event
 */
export async function deleteEvent(
  eventId: number,
  caller: { id: number; role: Role },
): Promise<void> {
  const event = await findEventById(eventId);
  if (!event) {
    throw new AppError(404, 'Event not found');
  }
  if (event.organizer_id !== caller.id) {
    throw new AppError(403, 'You are not allowed to delete this event');
  }

  const confirmed = await countConfirmedBookings(eventId);
  if (confirmed > 0) {
    throw new AppError(
      400,
      'Event cannot be deleted because it has confirmed bookings',
    );
  }

  await deleteEventRow(eventId);
}

export function serializeEventResponse(row: EventRow) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: row.date.toISOString(),
    location: row.location,
    total_seats: row.total_seats,
    available_seats: row.available_seats,
    price: Number.parseFloat(row.price).toFixed(2),
    organizer_id: row.organizer_id,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

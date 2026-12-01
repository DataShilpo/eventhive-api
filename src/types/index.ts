/**
 * Standard success envelope:
 *   { success: true, message: "<operation description>", data: ... }
 * Standard error envelope:
 *   { success: false, message: "...", errors?: [{ field, message }] }
 */
export interface SuccessEnvelope<T> {
  success: true;
  message: string;
  data: T;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface ErrorResponse {
  success: false;
  message: string;
  errors?: FieldError[];
}

export type Role = 'attendee' | 'organizer';

export interface AuthUser {
  id: number;
  role: Role;
}

export interface UserRow {
  id: number;
  name: string;
  email: string;
  password: string;
  role: Role;
  created_at: Date;
  updated_at: Date;
}

export interface OrganizerRow {
  id: number;
  name: string;
  email: string;
}

export interface EventRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface EventWithOrganizerRow extends EventRow {
  organizer?: {
    id: number;
    name: string;
    email: string;
  };
}

export interface BookingRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: 'confirmed' | 'cancelled';
  created_at: Date;
  updated_at: Date;
}

export interface UserBookingRow {
  id: number;
  event: {
    id: number;
    title: string;
    date: Date;
    location: string;
  };
  tickets_booked: number;
  total_price: string;
  status: 'confirmed' | 'cancelled';
  created_at: Date;
}

export function toISOString(value: Date): string {
  return value.toISOString();
}

export function serializeUser(row: Omit<UserRow, 'password'>) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    created_at: toISOString(row.created_at),
    updated_at: toISOString(row.updated_at),
  };
}

export function serializeEvent(row: EventRow) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: toISOString(row.date),
    location: row.location,
    total_seats: row.total_seats,
    available_seats: row.available_seats,
    price: Number.parseFloat(row.price).toFixed(2),
    organizer_id: row.organizer_id,
    created_at: toISOString(row.created_at),
    updated_at: toISOString(row.updated_at),
  };
}

export function serializeEventWithOrganizer(row: EventRow, organizer: OrganizerRow) {
  return {
    ...serializeEvent(row),
    organizer: {
      id: organizer.id,
      name: organizer.name,
      email: organizer.email,
    },
  };
}

export function serializeBooking(row: BookingRow) {
  return {
    id: row.id,
    event_id: row.event_id,
    attendee_id: row.attendee_id,
    tickets_booked: row.tickets_booked,
    total_price: Number.parseFloat(row.total_price).toFixed(2),
    status: row.status,
    created_at: toISOString(row.created_at),
    updated_at: toISOString(row.updated_at),
  };
}

export function serializeUserBooking(row: UserBookingRow) {
  return {
    id: row.id,
    event: {
      id: row.event.id,
      title: row.event.title,
      date: toISOString(row.event.date),
      location: row.event.location,
    },
    tickets_booked: row.tickets_booked,
    total_price: Number.parseFloat(row.total_price).toFixed(2),
    status: row.status,
    created_at: toISOString(row.created_at),
  };
}

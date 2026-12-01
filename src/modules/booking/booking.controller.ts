import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  bookEventTickets,
  cancelBooking,
  getUserBookings,
} from './booking.service.js';
import type { CreateBookingInput } from './booking.validation.js';

export const createBookingController = asyncHandler(async (req, res) => {
  const input = req.body as CreateBookingInput;
  const booking = await bookEventTickets(input, req.user!);
  res.status(201).json({
    success: true,
    message: 'Tickets booked successfully',
    data: {
      id: booking.id,
      event_id: booking.event_id,
      attendee_id: booking.attendee_id,
      tickets_booked: booking.tickets_booked,
      total_price: Number.parseFloat(booking.total_price).toFixed(2),
      status: booking.status,
      created_at: booking.created_at.toISOString(),
      updated_at: booking.updated_at.toISOString(),
    },
  });
});

export const listUserBookingsController = asyncHandler(async (req, res) => {
  const rows = await getUserBookings(req.user!.id);
  res.status(200).json({
    success: true,
    message: 'Bookings retrieved successfully',
    data: rows.map(({ booking, event }) => ({
      id: booking.id,
      event: {
        id: event.id,
        title: event.title,
        date: event.date.toISOString(),
        location: event.location,
      },
      tickets_booked: booking.tickets_booked,
      total_price: Number.parseFloat(booking.total_price).toFixed(2),
      status: booking.status,
      created_at: booking.created_at.toISOString(),
    })),
  });
});

export const cancelBookingController = asyncHandler(async (req, res) => {
  const bookingId = Number(req.params.id);
  const booking = await cancelBooking(bookingId, req.user!);
  res.status(200).json({
    success: true,
    message: 'Booking cancelled successfully',
    data: {
      id: booking.id,
      event_id: booking.event_id,
      attendee_id: booking.attendee_id,
      tickets_booked: booking.tickets_booked,
      total_price: Number.parseFloat(booking.total_price).toFixed(2),
      status: booking.status,
      created_at: booking.created_at.toISOString(),
      updated_at: booking.updated_at.toISOString(),
    },
  });
});

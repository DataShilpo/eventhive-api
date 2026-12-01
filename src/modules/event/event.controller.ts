import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import {
  createEvent,
  deleteEvent,
  getEventById,
  getEvents,
  serializeEventResponse,
  updateEvent,
} from './event.service.js';
import type { CreateEventInput, UpdateEventInput } from './event.validation.js';

export const createEventController = asyncHandler(async (req, res) => {
  const input = req.body as CreateEventInput;
  const event = await createEvent(input, req.user!.id);
  res.status(201).json({
    success: true,
    message: 'Event created successfully',
    data: serializeEventResponse(event),
  });
});

export const listEventsController = asyncHandler(async (req, res) => {
  const search = (req.query as { search?: string }).search;
  const events = await getEvents(search);
  res.status(200).json({
    success: true,
    message: 'Events retrieved successfully',
    data: events.map((event) => serializeEventResponse(event)),
  });
});

export const getEventController = asyncHandler(async (req, res) => {
  const eventId = Number(req.params.id);
  const result = await getEventById(eventId);
  if (!result) {
    throw new AppError(404, 'Event not found');
  }
  const { event, organizer } = result;
  res.status(200).json({
    success: true,
    message: 'Event retrieved successfully',
    data: {
      ...serializeEventResponse(event),
      organizer: organizer
        ? { id: organizer.id, name: organizer.name, email: organizer.email }
        : null,
    },
  });
});

export const updateEventController = asyncHandler(async (req, res) => {
  const eventId = Number(req.params.id);
  const fields = req.body as UpdateEventInput;
  const event = await updateEvent(eventId, req.user!, fields);
  res.status(200).json({
    success: true,
    message: 'Event updated successfully',
    data: serializeEventResponse(event),
  });
});

export const deleteEventController = asyncHandler(async (req, res) => {
  const eventId = Number(req.params.id);
  await deleteEvent(eventId, req.user!);
  res.status(200).json({
    success: true,
    message: 'Event deleted successfully',
    data: null,
  });
});

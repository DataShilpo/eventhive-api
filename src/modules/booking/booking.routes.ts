import { Router } from 'express';
import {
  cancelBookingController,
  createBookingController,
  listUserBookingsController,
} from './booking.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validateBody, validateParam } from '../../middleware/validate.middleware.js';
import { idParamSchema } from '../../utils/params.js';
import { createBookingSchema } from './booking.validation.js';

const router = Router();

// POST /api/v1/bookings - attendee or organizer
router.post(
  '/',
  authenticate,
  validateBody(createBookingSchema),
  createBookingController,
);

// GET /api/v1/bookings - any authenticated user, own bookings only
router.get(
  '/',
  authenticate,
  listUserBookingsController,
);

// PATCH /api/v1/bookings/:id/cancel - booking owner
router.patch(
  '/:id/cancel',
  authenticate,
  validateParam('id', idParamSchema),
  cancelBookingController,
);

export default router;

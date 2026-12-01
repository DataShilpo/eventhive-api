import { Router } from 'express';
import { validateParam } from '../../middleware/validate.middleware.js';
import { idParamSchema } from '../../utils/params.js';
import {
  createEventController,
  deleteEventController,
  getEventController,
  listEventsController,
  updateEventController,
} from './event.controller.js';
import { authenticate, requireRole } from '../../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../middleware/validate.middleware.js';
import {
  createEventSchema,
  listEventsQuerySchema,
  updateEventSchema,
} from './event.validation.js';

const router = Router();

// GET /api/v1/events - public (optional ?search=)
router.get(
  '/',
  validateQuery(listEventsQuerySchema),
  listEventsController,
);

// GET /api/v1/events/:id - public
router.get('/:id', validateParam('id', idParamSchema), getEventController);

// POST /api/v1/events - organizer only
router.post(
  '/',
  authenticate,
  requireRole('organizer'),
  validateBody(createEventSchema),
  createEventController,
);

// PATCH /api/v1/events/:id - organizer who owns the event
router.patch(
  '/:id',
  authenticate,
  validateParam('id', idParamSchema),
  validateBody(updateEventSchema),
  updateEventController,
);

// DELETE /api/v1/events/:id - organizer who owns the event
router.delete(
  '/:id',
  authenticate,
  validateParam('id', idParamSchema),
  deleteEventController,
);

export default router;

import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
  type CreateEventInput,
  type UpdateEventInput,
} from './events.schema.js';
import {
  createEvent,
  deleteEvent,
  getEventById,
  listEvents,
  searchEvents,
  updateEvent,
} from './events.service.js';

export const eventsRouter = Router();

// Register /search before /:id so "search" is never parsed as an event id
eventsRouter.get('/search', async (req, res, next) => {
  try {
    const filters = searchEventsSchema.parse(req.query);
    const events = await searchEvents(filters);
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
});

eventsRouter.get('/', async (_req, res, next) => {
  try {
    const events = await listEvents();
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
});

eventsRouter.get('/:id', async (req, res, next) => {
  try {
    const event = await getEventById(req.params.id);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
});

eventsRouter.post(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  validateBody(createEventSchema),
  async (req, res, next) => {
    try {
      const event = await createEvent(req.body as CreateEventInput);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  },
);

eventsRouter.put(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  validateBody(updateEventSchema),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const event = await updateEvent(id, req.body as UpdateEventInput);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  },
);

eventsRouter.delete('/:id', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    await deleteEvent(id);
    res.status(200).json({ message: 'Event deleted' });
  } catch (err) {
    next(err);
  }
});

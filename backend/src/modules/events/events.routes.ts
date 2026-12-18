import { Router } from "express";
import { paginationQuerySchema } from "../../lib/pagination.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { holdRateLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import {
  addSeatsSchema,
  bookTicketsSchema,
  type AddSeatsInput,
  type BookTicketsInput,
} from "../bookings/bookings.schema.js";
import { addEventSeats, bookTickets } from "../bookings/bookings.service.js";
import {
  getSeatsQuerySchema,
  holdSeatsSchema,
  type HoldSeatsInput,
} from "../seats/seats.schema.js";
import { holdSeats, listEventSeats } from "../seats/seats.service.js";
import {
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
  type CreateEventInput,
  type UpdateEventInput,
} from "./events.schema.js";
import {
  createEvent,
  deleteEvent,
  getEventById,
  listEvents,
  listEventsPaginated,
  listFeaturedEvents,
  searchEvents,
  searchEventsPaginated,
  updateEvent,
} from "./events.service.js";

export const eventsRouter = Router();

// Register /search and /featured before /:id so they are never parsed as an event id
eventsRouter.get("/featured", async (req, res, next) => {
  try {
    const rawLimit = Number(req.query.limit ?? 5);
    const limit = Number.isFinite(rawLimit) ? rawLimit : 5;
    const rawVenue =
      typeof req.query.venue === "string"
        ? req.query.venue
        : typeof req.query.location === "string"
          ? req.query.location
          : undefined;
    const events = await listFeaturedEvents(limit, rawVenue);
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
});

eventsRouter.get("/search", async (req, res, next) => {
  try {
    const filters = searchEventsSchema.parse(req.query);
    if (filters.page !== undefined || filters.limit !== undefined) {
      const result = await searchEventsPaginated(filters);
      res.status(200).json(result);
      return;
    }
    const events = await searchEvents(filters);
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
});

eventsRouter.get("/", async (req, res, next) => {
  try {
    const pagination = paginationQuerySchema.parse(req.query);
    if (pagination.page !== undefined || pagination.limit !== undefined) {
      const result = await listEventsPaginated(pagination);
      res.status(200).json(result);
      return;
    }
    const events = await listEvents();
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
});

eventsRouter.get("/:id", async (req, res, next) => {
  try {
    const event = await getEventById(req.params.id);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
});

eventsRouter.post(
  "/",
  requireAuth,
  requireRole("ADMIN"),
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
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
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

eventsRouter.delete(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      await deleteEvent(id);
      res.status(200).json({ message: "Event deleted" });
    } catch (err) {
      next(err);
    }
  },
);

eventsRouter.get("/:id/seats", async (req, res, next) => {
  try {
    const { showtimeId } = getSeatsQuerySchema.parse(req.query);
    const result = await listEventSeats(String(req.params.id), showtimeId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

eventsRouter.post(
  "/:id/hold",
  holdRateLimiter,
  requireAuth,
  validateBody(holdSeatsSchema),
  async (req, res, next) => {
    try {
      const eventId = String(req.params.id);
      const { showtimeId, seatIds } = req.body as HoldSeatsInput;
      const seats = await holdSeats(req.user!.id, eventId, showtimeId, seatIds);
      res.status(200).json({ seats, holdExpiresAt: seats[0]?.holdExpiresAt ?? null });
    } catch (err) {
      next(err);
    }
  },
);

eventsRouter.post(
  "/:id/book",
  requireAuth,
  validateBody(bookTicketsSchema),
  async (req, res, next) => {
    try {
      const eventId = String(req.params.id);
      const booking = await bookTickets(
        req.user!.id,
        eventId,
        req.body as BookTicketsInput,
      );
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  },
);

eventsRouter.post(
  "/:id/add-seats",
  requireAuth,
  requireRole("ADMIN"),
  validateBody(addSeatsSchema),
  async (req, res, next) => {
    try {
      const eventId = String(req.params.id);
      const { showtimeId, seats, tierId } = req.body as AddSeatsInput;
      const event = await addEventSeats(eventId, showtimeId, seats, tierId);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  },
);

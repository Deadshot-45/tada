import { Router } from "express";
import { paginationQuerySchema } from "../../lib/pagination.js";
import { requireAuth } from "../../middleware/auth.js";
import {
  cancelBooking,
  getBookingById,
  getUserBookings,
  getUserBookingsPaginated,
} from "./bookings.service.js";

export const bookingsRouter = Router();

bookingsRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const pagination = paginationQuerySchema.parse(req.query);
    if (pagination.page !== undefined || pagination.limit !== undefined) {
      const result = await getUserBookingsPaginated(req.user!.id, pagination);
      res.status(200).json(result);
      return;
    }
    const bookings = await getUserBookings(req.user!.id);
    res.status(200).json({ bookings });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const bookingId = String(req.params.id);
    const booking = await getBookingById(req.user!.id, bookingId);
    console.log(booking);
    res.status(200).json({ booking });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.post("/:id", requireAuth, async (req, res, next) => {
  try {
    const bookingId = String(req.params.id);
    const booking = await cancelBooking(req.user!.id, bookingId);
    res.status(200).json({ booking });
  } catch (err) {
    next(err);
  }
});

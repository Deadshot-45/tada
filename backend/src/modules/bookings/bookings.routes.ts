import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { cancelBooking, getUserBookings } from './bookings.service.js';

export const bookingsRouter = Router();

bookingsRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const bookings = await getUserBookings(req.user!.id);
    res.status(200).json({ bookings });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const bookingId = String(req.params.id);
    const booking = await cancelBooking(req.user!.id, bookingId);
    res.status(200).json({ booking });
  } catch (err) {
    next(err);
  }
});

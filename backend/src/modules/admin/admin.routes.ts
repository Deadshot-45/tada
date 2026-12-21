import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  adminBookingsQuerySchema,
  adminListPaginationSchema,
  adminReportExportSchema,
  adminTransactionsQuerySchema,
  dateRangeQuerySchema,
} from './admin.schema.js';
import {
  exportAdminReportCsv,
  getAdminBookingDetail,
  getAdminDashboard,
  getEventAnalyticsDetail,
  getEventAnalyticsListPaginated,
  getVenueAnalyticsPaginated,
  listAdminBookings,
  listAdminTransactions,
} from './admin.service.js';

export const adminRouter = Router();

// Every admin route requires a verified session and ADMIN role.
adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/dashboard', async (req, res, next) => {
  try {
    const query = dateRangeQuerySchema.parse(req.query);
    const dashboard = await getAdminDashboard(query);
    res.status(200).json(dashboard);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/events/analytics', async (req, res, next) => {
  try {
    const query = adminListPaginationSchema.parse(req.query);
    const result = await getEventAnalyticsListPaginated(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/events/:id/analytics', async (req, res, next) => {
  try {
    const detail = await getEventAnalyticsDetail(String(req.params.id));
    res.status(200).json(detail);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/venues/analytics', async (req, res, next) => {
  try {
    const query = adminListPaginationSchema.parse(req.query);
    const result = await getVenueAnalyticsPaginated(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/bookings', async (req, res, next) => {
  try {
    const query = adminBookingsQuerySchema.parse(req.query);
    const result = await listAdminBookings(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/bookings/:id', async (req, res, next) => {
  try {
    const booking = await getAdminBookingDetail(String(req.params.id));
    res.status(200).json({ booking });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/transactions', async (req, res, next) => {
  try {
    const query = adminTransactionsQuerySchema.parse(req.query);
    const result = await listAdminTransactions(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/transactions/:bookingId', async (req, res, next) => {
  try {
    const booking = await getAdminBookingDetail(String(req.params.bookingId));
    res.status(200).json({
      transaction: {
        bookingId: booking.id,
        reference: booking.reference,
        customer: booking.customer,
        event: booking.event,
        bookingStatus: booking.bookingStatus,
        paymentStatus: booking.paymentStatus,
        refundAmount: booking.refundAmount,
        refundedAt: booking.refundedAt,
        ...booking.transaction,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/reports/export', async (req, res, next) => {
  try {
    const query = adminReportExportSchema.parse(req.query);
    const { filename, csv } = await exportAdminReportCsv(query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
});

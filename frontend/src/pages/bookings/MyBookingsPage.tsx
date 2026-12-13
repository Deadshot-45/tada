import { useEffect, useMemo, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { AlertTriangle, CalendarDays, Clock3, MapPin, Ticket } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { ApiError } from "../../api/client";
import { cancelBookingApi, fetchMyBookingsPage } from "../../api/bookings";
import { LazyRenderSection } from "../../components/LazyRenderSection";
import { useIntersectionObserver } from "../../hooks/useIntersectionObserver";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import type { BookingItem } from "../../types/api";
import BookingLoading from "./BookingLoading";

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getSeatLabels(booking: BookingItem): string[] {
  return (booking.bookedSeats ?? []).map(({ seat, seatId }) =>
    seat ? `${seat.rowLabel}${seat.seatNumber}` : seatId,
  );
}

function getQrPayload(booking: BookingItem): string {
  return JSON.stringify({
    version: 1,
    bookingId: booking.id,
    status: booking.status,
    event: {
      id: booking.eventId,
      name: booking.event.name,
      category: booking.event.category,
      venue: booking.event.venue,
      dateTime: booking.showtime?.dateTime ?? booking.event.dateTime,
      timeSlot: booking.showtime?.label ?? null,
    },
    ticketCount: getSeatLabels(booking).length || booking.tickets,
    tier: booking.tier?.name ?? null,
    seats: getSeatLabels(booking),
    totalPrice: Number(booking.totalPrice),
  });
}

export function MyBookingsPage() {
  const queryClient = useQueryClient();
  const [activeBooking, setActiveBooking] = useState<BookingItem | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<BookingItem | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const {
    data: paginatedBookings,
    isLoading,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ["bookings", "paginated"],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchMyBookingsPage({ page: pageParam, limit: 10 }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore ? lastPage.pagination.page + 1 : undefined,
  });

  const bookings = useMemo(
    () => paginatedBookings?.pages.flatMap((page) => page.bookings) ?? [],
    [paginatedBookings],
  );
  const totalBookings =
    paginatedBookings?.pages[0]?.pagination.total ?? bookings.length;

  const { ref: loadMoreRef, isIntersecting: isLoadMoreVisible } =
    useIntersectionObserver<HTMLDivElement>({
      rootMargin: "200px 0px",
      triggerOnce: false,
      enabled: Boolean(hasNextPage) && !isFetchingNextPage,
    });

  useEffect(() => {
    if (isLoadMoreVisible && hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [isLoadMoreVisible, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => cancelBookingApi(bookingId),
    onSuccess: async () => {
      setBookingToCancel(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["events"] }),
        queryClient.invalidateQueries({ queryKey: ["event"] }),
        queryClient.invalidateQueries({ queryKey: ["seats"] }),
      ]);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          My Bookings
        </h1>
        <p className="text-sm text-muted-foreground">
          Your tickets, event times, and booking details.
        </p>
      </div>

      {cancelMutation.error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {cancelMutation.error instanceof ApiError
            ? cancelMutation.error.message
            : "Unable to cancel booking."}
        </div>
      )}

      {isLoading && <BookingLoading isLoading={isLoading} />}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          Failed to load bookings.
        </div>
      )}

      {!isLoading && !error && bookings.length === 0 && (
        <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
          You have not booked any tickets yet.
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {bookings.map((booking, index) => {
          const isCancelled = booking.status === "CANCELLED";
          const showtimeDate =
            booking.showtime?.dateTime ?? booking.event.dateTime;
          const isPast = new Date(showtimeDate) <= new Date();
          const seatLabels = getSeatLabels(booking);
          const ticketCount = seatLabels.length || booking.tickets;
          return (
            <LazyRenderSection
              key={booking.id}
              eager={index < 6}
              minHeightClass="min-h-[220px]"
            >
              <Card className="overflow-hidden shadow-sm">
              <div className="flex items-start justify-between gap-4 border-b border-border p-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-foreground">
                      {booking.event.name}
                    </h2>
                    <Badge variant={isCancelled ? "outline" : "secondary"}>
                      {booking.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {booking.event.category} · {booking.event.eventCode}
                  </p>
                </div>
                <Ticket
                  className="mt-1 h-5 w-5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-3 p-5">
                <p className="flex flex-wrap items-center gap-2 text-sm text-foreground">
                  <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span>{formatDateTime(showtimeDate)}</span>
                  {booking.showtime?.label && (
                    <span className="text-xs text-muted-foreground">
                      · {booking.showtime.label}
                    </span>
                  )}
                </p>
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4 shrink-0" /> {booking.event.venue}
                </p>
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock3 className="h-4 w-4 shrink-0" />
                  Booked:{" "}
                  {formatDateTime(booking.bookedAt ?? booking.createdAt)}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <p className="text-sm text-foreground">
                    {ticketCount} {ticketCount === 1 ? "ticket" : "tickets"}
                    {seatLabels.length > 0 && (
                      <span className="text-muted-foreground">
                        {" "}
                        · {seatLabels.join(", ")}
                      </span>
                    )}
                    {booking.tier?.name && (
                      <span className="text-muted-foreground">
                        {" "}
                        · {booking.tier.name}
                      </span>
                    )}
                    <span className="ml-2 font-semibold tabular-nums">
                      ${Number(booking.totalPrice).toFixed(2)}
                    </span>
                  </p>
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setActiveBooking(booking)}
                      className="flex-1 sm:flex-initial"
                    >
                      View ticket details
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={
                        isCancelled || isPast || cancelMutation.isPending
                      }
                      onClick={() => setBookingToCancel(booking)}
                      className="flex-1 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive sm:flex-initial"
                    >
                      {isCancelled
                        ? "Cancelled"
                        : isPast
                          ? "Event Ended"
                          : "Cancel Booking"}
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
            </LazyRenderSection>
          );
        })}
      </div>

      {(hasNextPage || isFetchingNextPage) && (
        <div
          ref={loadMoreRef}
          aria-label="Loading more bookings"
          className="flex items-center justify-center py-6 text-xs font-medium text-muted-foreground"
        >
          {isFetchingNextPage
            ? "Loading more bookings..."
            : `Showing ${bookings.length} of ${totalBookings} bookings`}
        </div>
      )}

      <Dialog
        open={activeBooking !== null}
        onOpenChange={(open) => !open && setActiveBooking(null)}
      >
        {activeBooking && (
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>{activeBooking.event.name} ticket</DialogTitle>
              <DialogDescription className="pb-4">
                Booking {activeBooking.id} · {activeBooking.status}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5">
              <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-white p-5 text-center">
                <QRCodeSVG
                  value={getQrPayload(activeBooking)}
                  size={200}
                  level="M"
                  marginSize={2}
                  title={`QR code for booking ${activeBooking.id}`}
                  role="img"
                  aria-label={`QR code for booking ${activeBooking.id}`}
                />
                <p className="text-xs text-muted-foreground">
                  Scan to read the ticket and event details for booking{" "}
                  {activeBooking.id}.
                </p>
              </div>

              <section
                aria-label="Event details"
                className="space-y-3 rounded-xl border border-border p-4"
              >
                <h3 className="font-semibold text-foreground">Event details</h3>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Event</dt>
                    <dd className="font-medium">{activeBooking.event.name}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Category</dt>
                    <dd className="font-medium">
                      {activeBooking.event.category}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Venue</dt>
                    <dd className="font-medium">{activeBooking.event.venue}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Event code</dt>
                    <dd className="font-medium">
                      {activeBooking.event.eventCode}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Date and time</dt>
                    <dd className="font-medium">
                      {formatDateTime(
                        activeBooking.showtime?.dateTime ??
                          activeBooking.event.dateTime,
                      )}
                    </dd>
                  </div>
                  {activeBooking.showtime?.label && (
                    <div>
                      <dt className="text-muted-foreground">Time slot</dt>
                      <dd className="font-medium">
                        {activeBooking.showtime.label}
                      </dd>
                    </div>
                  )}
                  {activeBooking.event.description && (
                    <div className="sm:col-span-2">
                      <dt className="text-muted-foreground">
                        About this event
                      </dt>
                      <dd>{activeBooking.event.description}</dd>
                    </div>
                  )}
                </dl>
              </section>

              <section
                aria-label="Booking details"
                className="space-y-3 rounded-xl border border-border p-4"
              >
                <h3 className="font-semibold text-foreground">
                  Booking details
                </h3>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Status</dt>
                    <dd className="font-medium">{activeBooking.status}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Booked on</dt>
                    <dd className="font-medium">
                      {formatDateTime(
                        activeBooking.bookedAt ?? activeBooking.createdAt,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Tickets</dt>
                    <dd className="font-medium">
                      {getSeatLabels(activeBooking).length ||
                        activeBooking.tickets}
                    </dd>
                  </div>
                  {activeBooking.tier?.name && (
                    <div>
                      <dt className="text-muted-foreground">Pass / tier</dt>
                      <dd className="font-medium">{activeBooking.tier.name}</dd>
                    </div>
                  )}
                  {getSeatLabels(activeBooking).length > 0 && (
                    <div>
                      <dt className="text-muted-foreground">Seats</dt>
                      <dd className="font-medium">
                        {getSeatLabels(activeBooking).join(", ")}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-muted-foreground">Total paid</dt>
                    <dd className="font-semibold">
                      ${Number(activeBooking.totalPrice).toFixed(2)}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          </DialogContent>
        )}
      </Dialog>

      <Dialog
        open={Boolean(bookingToCancel)}
        onOpenChange={(open) => {
          if (!open && !cancelMutation.isPending) {
            setBookingToCancel(null);
          }
        }}
      >
        {bookingToCancel && (
          <DialogContent className="max-w-sm overflow-hidden border-border/80 bg-card/95 p-0 shadow-2xl backdrop-blur-xl">
            <motion.div
              initial={
                shouldReduceMotion ? false : { opacity: 0, scale: 0.94, y: 10 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{
                type: "spring",
                stiffness: 380,
                damping: 28,
                mass: 0.8,
              }}
              className="relative"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-destructive/12 via-destructive/5 to-transparent"
              />
              <div className="relative px-6 pt-6 pb-5">
                <motion.div
                  initial={
                    shouldReduceMotion
                      ? false
                      : { scale: 0.72, rotate: -10 }
                  }
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{
                    type: "spring",
                    stiffness: 420,
                    damping: 20,
                    delay: 0.05,
                  }}
                  className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20 shadow-sm"
                >
                  <AlertTriangle className="h-5 w-5" />
                </motion.div>

                <DialogHeader className="space-y-2 text-left">
                  <DialogTitle className="text-lg font-bold tracking-tight">
                    Cancel booking?
                  </DialogTitle>
                  <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                    This will permanently cancel your reservation and release your
                    seats back to availability.
                  </DialogDescription>
                </DialogHeader>

                <div className="mt-4 space-y-1.5 rounded-xl border border-border/70 bg-muted/40 px-3.5 py-3 text-sm">
                  <p className="font-semibold text-foreground">
                    {bookingToCancel.event.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(
                      bookingToCancel.showtime?.dateTime ??
                        bookingToCancel.event.dateTime,
                    )}
                    {bookingToCancel.showtime?.label
                      ? ` · ${bookingToCancel.showtime.label}`
                      : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {getSeatLabels(bookingToCancel).length > 0
                      ? `Seats: ${getSeatLabels(bookingToCancel).join(", ")}`
                      : `${bookingToCancel.tickets} ${bookingToCancel.tickets === 1 ? "ticket" : "tickets"}${bookingToCancel.tier?.name ? ` · ${bookingToCancel.tier.name}` : ""}`}
                    <span className="ml-2 font-semibold text-foreground tabular-nums">
                      ${Number(bookingToCancel.totalPrice).toFixed(2)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-muted/30 px-6 py-4 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  disabled={cancelMutation.isPending}
                  onClick={() => setBookingToCancel(null)}
                  className="sm:flex-1"
                >
                  Keep booking
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={cancelMutation.isPending}
                  onClick={() => cancelMutation.mutate(bookingToCancel.id)}
                  className="shadow-sm sm:flex-1"
                >
                  {cancelMutation.isPending
                    ? "Cancelling..."
                    : "Confirm cancellation"}
                </Button>
              </div>
            </motion.div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

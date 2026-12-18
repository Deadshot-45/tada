import React, { useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import QRCode from "react-native-qrcode-svg";
import { cancelBookingApi, fetchBookingById } from "../api/bookings";
import { ApiError } from "../api/client";
import { EventPosterImage } from "../components/EventPosterImage";
import { SkeletonBox } from "../components/Skeleton";
import { useTheme } from "../context/ThemeContext";
import type { AppStackParamList } from "../navigation/types";
import type { ThemeColors } from "../theme/colors";
import {
  extractShowFormatLabel,
  formatCurrency,
  formatDuration,
  formatEventDate,
  formatPaymentModeLabel,
  formatShowDateOnly,
  formatShowtimeOnly,
  getBookingQrPayload,
  getBookingSeatLabels,
} from "../utils/booking";

type Props = NativeStackScreenProps<AppStackParamList, "BookingDetail">;

export function BookingDetailScreen({ route }: Props) {
  const { bookingId } = route.params;
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const queryClient = useQueryClient();

  const { data: booking, refetch: refetchBooking } = useQuery({
    queryKey: ["bookings", bookingId],
    queryFn: () => fetchBookingById(bookingId),
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelBookingApi(bookingId),
    onSuccess: () => {
      void refetchBooking();
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
      Alert.alert(
        "Booking Cancelled",
        "Your booking has been cancelled and seats restored.",
      );
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError ? err.message : "Unable to cancel booking.";
      Alert.alert("Cancellation Failed", msg);
    },
  });

  if (!booking) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <View style={styles.qrCard}>
          <SkeletonBox width={185} height={185} borderRadius={12} />
          <SkeletonBox width="60%" height={14} />
          <SkeletonBox width="45%" height={12} />
        </View>
        <View style={styles.card}>
          <SkeletonBox width="75%" height={20} />
          <SkeletonBox width="50%" height={14} />
          <SkeletonBox width="90%" height={16} />
          <SkeletonBox width="80%" height={16} />
        </View>
      </ScrollView>
    );
  }

  function confirmCancel() {
    if (!booking) return;
    Alert.alert(
      "Cancel Booking",
      `Cancel ${booking.tickets} ticket(s) for ${booking.event.name}?`,
      [
        { text: "Keep Booking", style: "cancel" },
        {
          text: "Cancel Booking",
          style: "destructive",
          onPress: () => cancelMutation.mutate(),
        },
      ],
    );
  }

  const isCancelled = booking.status === "CANCELLED";
  const seatLabels = getBookingSeatLabels(booking);
  const qrPayload = getBookingQrPayload(booking);
  const showDateTime = booking.showtime?.dateTime ?? booking.event.dateTime;
  const txnDateTime =
    booking.transactionAt ?? booking.bookedAt ?? booking.createdAt;
  const showFormat = extractShowFormatLabel(booking.showtime?.label);
  const baseShowTime = formatShowtimeOnly(
    booking.showtime?.dateTime ?? booking.event.dateTime,
  );
  const showTimeDisplay = showFormat
    ? `${baseShowTime} (${showFormat})`
    : baseShowTime;

  const duration = booking.event.durationMinutes;
  const durationLabel = formatDuration(duration);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* QR Code Card */}
      <View style={styles.qrCard}>
        <QRCode
          value={qrPayload}
          size={185}
          backgroundColor="#ffffff"
          color="#09090b"
        />
        <Text style={styles.qrHint}>
          Show this QR code at the venue entrance
        </Text>
        <Text style={styles.bookingId}>Booking ID: {booking.id}</Text>
      </View>

      {/* Event Summary */}
      <View style={styles.card}>
        <View style={styles.eventHeader}>
          <EventPosterImage event={booking?.event} style={styles.thumb} />
          <View style={styles.eventMeta}>
            <View style={styles.rowBetween}>
              <Text style={styles.category}>{booking?.event.category}</Text>
              <View
                style={[
                  styles.badge,
                  isCancelled ? styles.badgeCancelled : styles.badgeConfirmed,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    isCancelled
                      ? styles.badgeTextCancelled
                      : styles.badgeTextConfirmed,
                  ]}
                >
                  {booking.status}
                </Text>
              </View>
            </View>
            <Text style={styles.eventName}>{booking.event.name}</Text>
            <Text style={styles.venue}>{booking.event.venue}</Text>
            {showFormat ? (
              <Text style={styles.venue}>Show: {showFormat}</Text>
            ) : null}
            {durationLabel ? (
              <Text style={styles.venue}>Duration: {durationLabel}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Show Date</Text>
          <Text style={styles.detailValue}>
            {formatShowDateOnly(showDateTime)}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Show Time</Text>
          <Text style={styles.detailValue}>{showTimeDisplay}</Text>
        </View>

        {seatLabels.length > 0 ? (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Seats ({seatLabels.length})</Text>
            <Text style={styles.detailValue}>{seatLabels.join(", ")}</Text>
          </View>
        ) : (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Tickets</Text>
            <Text style={styles.detailValue}>
              {booking.tier
                ? `${booking.tier.name} × ${booking.tickets}`
                : `${booking.tickets} ticket(s)`}
            </Text>
          </View>
        )}

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Booked On</Text>
          <Text style={styles.detailValue}>
            {formatEventDate(booking.bookedAt ?? booking.createdAt)}
          </Text>
        </View>

        {booking.cancelledAt ? (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Cancelled On</Text>
            <Text style={styles.detailValue}>
              {formatEventDate(booking.cancelledAt)}
            </Text>
          </View>
        ) : null}

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <Text style={styles.totalLabel}>Total Paid</Text>
          <Text style={styles.totalValue}>
            {formatCurrency(booking.totalPrice)}
          </Text>
        </View>
      </View>

      {/* Transaction Details */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Transaction Details</Text>
        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Txn ID</Text>
          <Text style={styles.detailValue}>
            {booking.transactionId ?? booking.id}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Txn Date & Time</Text>
          <Text style={styles.detailValue}>{formatEventDate(txnDateTime)}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Txn Mode</Text>
          <Text style={styles.detailValue}>
            {formatPaymentModeLabel(booking.paymentMode)}
          </Text>
        </View>

        {booking.paymentDetails ? (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Payment Details</Text>
            <Text style={styles.detailValue}>{booking.paymentDetails}</Text>
          </View>
        ) : null}
      </View>

      {!isCancelled ? (
        <Pressable
          style={[
            styles.cancelButton,
            cancelMutation.isPending && styles.disabled,
          ]}
          disabled={cancelMutation.isPending}
          onPress={confirmCancel}
        >
          {cancelMutation.isPending ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <Text style={styles.cancelButtonText}>Cancel Booking</Text>
          )}
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 16,
  },
  qrCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  qrHint: {
    color: "#3f3f46",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 4,
  },
  bookingId: {
    color: "#71717a",
    fontSize: 11,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  eventHeader: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  thumb: {
    width: 64,
    height: 82,
    borderRadius: 10,
    backgroundColor: colors.surfaceElevated,
  },
  eventMeta: {
    flex: 1,
    gap: 4,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  category: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  badge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeConfirmed: {
    backgroundColor: "rgba(34, 197, 94, 0.16)",
  },
  badgeCancelled: {
    backgroundColor: "rgba(239, 68, 68, 0.16)",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  badgeTextConfirmed: {
    color: colors.success,
  },
  badgeTextCancelled: {
    color: colors.danger,
  },
  eventName: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: "700",
  },
  venue: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 2,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  detailLabel: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  detailValue: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
    flexShrink: 1,
    textAlign: "right",
  },
  totalLabel: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  totalValue: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: "800",
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelButtonText: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.5,
  },
  });
}

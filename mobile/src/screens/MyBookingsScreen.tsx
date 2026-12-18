import React, { useMemo } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { cancelBookingApi, fetchMyBookingsPage } from "../api/bookings";
import { ApiError } from "../api/client";
import { SkeletonBox } from "../components/Skeleton";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import type { AppStackParamList } from "../navigation/types";
import type { ThemeColors } from "../theme/colors";
import type { BookingItem } from "../types/api";
import { formatCurrency, formatEventDate } from "../utils/booking";

export function MyBookingsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const navigation =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const queryClient = useQueryClient();

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["bookings"],
    queryFn: () => fetchMyBookingsPage({ page: 1, limit: 30 }),
    enabled: Boolean(user),
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => cancelBookingApi(bookingId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError ? err.message : "Unable to cancel booking.";
      Alert.alert("Cancellation Failed", msg);
    },
  });

  //function confirmCancel(booking: BookingItem) {
  //  Alert.alert(
  //    'Cancel Booking',
  //    `Cancel ${booking.tickets} ticket(s) for ${booking.event.name}?`,
  //    [
  //      { text: 'Keep Booking', style: 'cancel' },

  //    ],
  //  );
  //}

  function renderBooking({ item }: { item: BookingItem }) {
    const isCancelled = item.status === "CANCELLED";
    const seatLabels =
      item.bookedSeats
        ?.map((bs) =>
          bs.seat ? `${bs.seat.rowLabel}${bs.seat.seatNumber}` : null,
        )
        .filter(Boolean)
        .join(", ") ?? "";

    return (
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.eventName} numberOfLines={1}>
            {item.event.name}
          </Text>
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
              {item.status}
            </Text>
          </View>
        </View>

        <Text style={styles.meta}>{item.event.venue}</Text>
        <Text style={styles.meta}>
          {formatEventDate(item.showtime?.dateTime ?? item.event.dateTime)}
        </Text>

        {seatLabels ? (
          <Text style={styles.detail}>Seats: {seatLabels}</Text>
        ) : item.tier ? (
          <Text style={styles.detail}>
            {item.tier.name} × {item.tickets}
          </Text>
        ) : (
          <Text style={styles.detail}>{item.tickets} ticket(s)</Text>
        )}

        <View style={[styles.rowBetween, styles.footerRow]}>
          <Text style={styles.total}>{formatCurrency(item.totalPrice)}</Text>
          {/*{!isCancelled ? (
            <Pressable
              style={styles.cancelButton}
              onPress={() => confirmCancel(item)}
              disabled={cancelMutation.isPending}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          ) : null}*/}
          <Pressable onPress={() => navigation.navigate("BookingDetail", { bookingId: item.id })} style={styles.detailsButton}>
            <Text style={styles.detailsText}>Show Details</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>
          Sign in to view and manage your ticket bookings.
        </Text>
        <Pressable
          style={styles.signInButton}
          onPress={() => navigation.navigate("Login")}
        >
          <Text style={styles.signInButtonText}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  if (isLoading) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.listContent}
      >
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={styles.card}>
            <View style={styles.rowBetween}>
              <SkeletonBox width="60%" height={18} />
              <SkeletonBox width={74} height={20} borderRadius={6} />
            </View>
            <SkeletonBox width="48%" height={14} style={{ marginTop: 6 }} />
            <SkeletonBox width="55%" height={14} style={{ marginTop: 4 }} />
            <View style={[styles.rowBetween, styles.footerRow]}>
              <SkeletonBox width={65} height={18} />
              <SkeletonBox width={70} height={28} borderRadius={8} />
            </View>
          </View>
        ))}
      </ScrollView>
    );
  }

  const bookings = data?.bookings ?? [];

  return (
    <View style={styles.container}>
      <FlatList
        data={bookings}
        keyExtractor={(item) => item.id}
        renderItem={renderBooking}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.centered}>
            <Text style={styles.emptyText}>You have no bookings yet.</Text>
          </View>
        }
      />
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: 16,
    paddingBottom: 96,
    gap: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 4,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  eventName: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: "700",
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
  meta: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  detail: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
    marginTop: 4,
  },
  footerRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  total: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: "700",
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cancelText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: "600",
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: "center",
    marginBottom: 14,
  },
  signInButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  signInButtonText: {
    color: colors.primaryText,
    fontSize: 15,
    fontWeight: "700",
  },
  detailsButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  detailsText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "600",
  },
  });
}

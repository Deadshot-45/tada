import React, { useEffect, useMemo, useState } from "react";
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
import { ApiError } from "../api/client";
import {
  fetchEventById,
  fetchEventSeats,
  holdSeatsApi,
} from "../api/events";
import { TheaterSeatMap } from "../components/TheaterSeatMap";
import { SkeletonBox } from "../components/Skeleton";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import type { AppStackParamList } from "../navigation/types";
import type { ThemeColors } from "../theme/colors";
import type { SeatItem, TicketTierRecord } from "../types/api";
import {
  calculateSelectedSeatsTotal,
  formatCurrency,
  formatEventDate,
  resolveSeatingMode,
} from "../utils/booking";

type Props = NativeStackScreenProps<AppStackParamList, "EventBooking">;

export function EventBookingScreen({ route, navigation }: Props) {
  const { eventId, initialShowtimeId, language, hallName } = route.params;
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const queryClient = useQueryClient();

  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [ticketCount, setTicketCount] = useState(1);

  const eventQuery = useQuery({
    queryKey: ["event", eventId],
    queryFn: () => fetchEventById(eventId),
  });

  const event = eventQuery.data;
  const selectedShowtimeId =
    initialShowtimeId ?? event?.showtimeSlots?.[0]?.id ?? null;
  const activeSlot = event?.showtimeSlots?.find(
    (s) => s.id === selectedShowtimeId,
  );

  const seatsQuery = useQuery({
    queryKey: ["event-seats", eventId, selectedShowtimeId],
    queryFn: () => fetchEventSeats(eventId, selectedShowtimeId!),
    enabled: Boolean(selectedShowtimeId),
  });

  const seats = seatsQuery.data?.seats ?? [];
  const tiers: TicketTierRecord[] =
    seatsQuery.data?.tiers ?? event?.ticketTiers ?? [];

  useEffect(() => {
    if (tiers.length > 0 && !tiers.some((tier) => tier.id === selectedTierId)) {
      setSelectedTierId(tiers[0].id);
    }
  }, [tiers, selectedTierId]);

  const seatingMode = useMemo(() => {
    if (!event) return "SEAT_MAP";
    return resolveSeatingMode(event, seats);
  }, [event, seats]);

  const holdAndContinueMutation = useMutation({
    mutationFn: async () => {
      if (!selectedShowtimeId || selectedSeatIds.length === 0) {
        throw new Error("Select at least one seat.");
      }
      return holdSeatsApi(eventId, selectedShowtimeId, selectedSeatIds);
    },
    onSuccess: (heldSeats) => {
      void queryClient.invalidateQueries({
        queryKey: ["event-seats", eventId],
      });
      const selectedSet = new Set(selectedSeatIds);
      const seatLabels = seats
        .filter((s) => selectedSet.has(s.id))
        .map((s) => `${s.rowLabel}${s.seatNumber}`);
      const holdExpiresAt =
        heldSeats.find((s) => s.holdExpiresAt)?.holdExpiresAt ?? null;

      navigation.navigate("Checkout", {
        eventId,
        showtimeId: selectedShowtimeId!,
        hallName,
        language,
        dateTime:
          activeSlot?.dateTime ?? event?.dateTime ?? new Date().toISOString(),
        seatingMode: "SEAT_MAP",
        selectedSeatIds,
        selectedSeatLabels: seatLabels,
        holdExpiresAt,
        totalAmount: seatTotal,
      });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError ? err.message : "Unable to hold selected seats.";
      Alert.alert("Hold Error", msg);
    },
  });

  function handleTierContinue() {
    if (!selectedShowtimeId || !selectedTierId || !selectedTier) {
      Alert.alert("Selection Required", "Select a ticket tier to continue.");
      return;
    }
    navigation.navigate("Checkout", {
      eventId,
      showtimeId: selectedShowtimeId,
      hallName,
      language,
      dateTime:
        activeSlot?.dateTime ?? event?.dateTime ?? new Date().toISOString(),
      seatingMode: "TIER_ONLY",
      tierId: selectedTierId,
      tierName: selectedTier.name,
      tickets: ticketCount,
      unitPrice: Number(selectedTier.price) || 0,
      totalAmount: tierTotal,
    });
  }

  function toggleSeat(seat: SeatItem) {
    const isHeldByOther =
      seat.status === "HELD" && seat.heldByUserId !== user?.id;
    if (seat.status === "BOOKED" || isHeldByOther) {
      return;
    }
    setSelectedSeatIds((prev) =>
      prev.includes(seat.id)
        ? prev.filter((id) => id !== seat.id)
        : [...prev, seat.id],
    );
  }

  if (eventQuery.isLoading || !event) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <SkeletonBox width="68%" height={24} />
        <SkeletonBox width="45%" height={14} style={{ marginTop: 8 }} />
        <SkeletonBox width="40%" height={14} style={{ marginTop: 6, marginBottom: 24 }} />
        <SkeletonBox height={38} borderRadius={20} style={{ marginBottom: 18 }} />
        <SkeletonBox height={180} borderRadius={12} />
      </ScrollView>
    );
  }

  const selectedTier = tiers.find((t) => t.id === selectedTierId);
  const seatTotal = calculateSelectedSeatsTotal(
    selectedSeatIds,
    seats,
    event.ticketPrice,
  );
  const tierTotal = selectedTier ? Number(selectedTier.price) * ticketCount : 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{event.name}</Text>
      <Text style={styles.meta}>
        {hallName ?? event.venue}
        {language ? ` · ${language}` : ""}
      </Text>
      {activeSlot ? (
        <Text style={styles.slotSummary}>
          {formatEventDate(activeSlot.dateTime)}
        </Text>
      ) : null}

      {seatsQuery.isLoading ? (
        <View style={{ marginTop: 20, gap: 14 }}>
          <SkeletonBox height={38} borderRadius={20} />
          <SkeletonBox height={180} borderRadius={12} />
          <SkeletonBox height={48} borderRadius={12} />
        </View>
      ) : seatingMode === "SEAT_MAP" ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Seats</Text>
          <TheaterSeatMap
            seats={seats}
            selectedSeatIds={selectedSeatIds}
            fallbackPrice={event.ticketPrice}
            currentUserId={user?.id}
            onToggleSeat={toggleSeat}
          />

          <Pressable
            style={[
              styles.bookButton,
              (selectedSeatIds.length === 0 ||
                holdAndContinueMutation.isPending) &&
                styles.disabled,
            ]}
            disabled={
              selectedSeatIds.length === 0 || holdAndContinueMutation.isPending
            }
            onPress={() => holdAndContinueMutation.mutate()}
          >
            {holdAndContinueMutation.isPending ? (
              <ActivityIndicator color={colors.primaryText} />
            ) : (
              <Text style={styles.bookButtonText}>
                Continue · {selectedSeatIds.length} Seat(s) ·{" "}
                {formatCurrency(seatTotal)}
              </Text>
            )}
          </Pressable>
        </View>
      ) : (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Ticket Tier</Text>
          {tiers.map((tier) => {
            const active = tier.id === selectedTierId;
            return (
              <Pressable
                key={tier.id}
                style={[styles.tierCard, active && styles.tierCardActive]}
                onPress={() => setSelectedTierId(tier.id)}
              >
                <View>
                  <Text style={styles.tierName}>{tier.name}</Text>
                  <Text style={styles.tierAvail}>
                    {tier.seatsAvailable} available
                  </Text>
                </View>
                <Text style={styles.tierPrice}>
                  {formatCurrency(tier.price)}
                </Text>
              </Pressable>
            );
          })}

          <View style={styles.stepperRow}>
            <Text style={styles.stepperLabel}>Tickets</Text>
            <View style={styles.stepperControls}>
              <Pressable
                style={styles.stepperButton}
                onPress={() => setTicketCount((c) => Math.max(1, c - 1))}
              >
                <Text style={styles.stepperBtnText}>-</Text>
              </Pressable>
              <Text style={styles.stepperValue}>{ticketCount}</Text>
              <Pressable
                style={styles.stepperButton}
                onPress={() =>
                  setTicketCount((c) =>
                    Math.min(selectedTier?.seatsAvailable ?? 10, c + 1),
                  )
                }
              >
                <Text style={styles.stepperBtnText}>+</Text>
              </Pressable>
            </View>
          </View>

          <Pressable
            style={[styles.bookButton, !selectedTierId && styles.disabled]}
            disabled={!selectedTierId}
            onPress={handleTierContinue}
          >
            <Text style={styles.bookButtonText}>
              Continue · {ticketCount} Ticket(s) · {formatCurrency(tierTotal)}
            </Text>
          </Pressable>
        </View>
      )}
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
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: "700",
  },
  meta: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 4,
  },
  slotSummary: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "600",
    marginTop: 4,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 20,
    marginBottom: 10,
  },
  rowGap: {
    gap: 8,
  },
  slotChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  slotChipActive: {
    borderColor: colors.primary,
    backgroundColor: "rgba(245, 158, 11, 0.14)",
  },
  slotText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  slotTextActive: {
    color: colors.primary,
  },
  loader: {
    marginTop: 24,
  },
  section: {
    marginTop: 8,
  },
  seatRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  rowLabel: {
    width: 28,
    color: colors.textSecondary,
    fontWeight: "700",
  },
  seatsWrap: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  seatBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  seatUnavailable: {
    opacity: 0.35,
  },
  seatSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  seatText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  seatTextSelected: {
    color: colors.primaryText,
  },
  tierCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tierCardActive: {
    borderColor: colors.primary,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
  },
  tierName: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  tierAvail: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  tierPrice: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: "700",
  },
  stepperRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 16,
  },
  stepperLabel: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "600",
  },
  stepperControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  stepperButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperBtnText: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  stepperValue: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    minWidth: 24,
    textAlign: "center",
  },
  bookButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 18,
  },
  disabled: {
    opacity: 0.5,
  },
  bookButtonText: {
    color: colors.primaryText,
    fontSize: 15,
    fontWeight: "700",
  },
  });
}

import React, { useMemo } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { fetchEventById } from "../api/events";
import { EventPosterImage } from "../components/EventPosterImage";
import { SkeletonBox } from "../components/Skeleton";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import type { AppStackParamList } from "../navigation/types";
import type { ThemeColors } from "../theme/colors";
import {
  formatCurrency,
  formatDuration,
  formatEventDate,
} from "../utils/booking";

type Props = NativeStackScreenProps<AppStackParamList, "EventDetail">;

export function EventDetailScreen({ route, navigation }: Props) {
  const { eventId } = route.params;
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const eventQuery = useQuery({
    queryKey: ["event", eventId],
    queryFn: () => fetchEventById(eventId),
  });

  const event = eventQuery.data;

  if (eventQuery.isLoading || !event) {
    return (
      <ScrollView style={styles.wrapper} contentContainerStyle={styles.content}>
        <SkeletonBox height={220} borderRadius={16} style={{ marginBottom: 16 }} />
        <View style={styles.badgeRow}>
          <SkeletonBox width={80} height={14} />
          <SkeletonBox width={100} height={14} />
        </View>
        <SkeletonBox width="75%" height={28} style={{ marginBottom: 14 }} />
        <View style={styles.infoCard}>
          <SkeletonBox width="100%" height={18} />
          <SkeletonBox width="90%" height={18} />
          <SkeletonBox width="65%" height={18} />
        </View>
        <SkeletonBox width="45%" height={18} style={{ marginTop: 20, marginBottom: 8 }} />
        <SkeletonBox width="100%" height={64} />
      </ScrollView>
    );
  }

  const isPast = new Date(event.dateTime) <= new Date();
  const soldOut = event.seatsAvailable <= 0;
  const unavailable = isPast || soldOut;
  const showtimesCount = event.showtimeSlots?.length ?? 0;
  const durationLabel = formatDuration(event.durationMinutes);

  function handleBookPress() {
    if (!event || unavailable) {
      return;
    }
    if (!user) {
      navigation.navigate("Login");
      return;
    }
    navigation.navigate("CinemaHalls", {
      eventId: event.id,
      title: `Cinema Halls · ${event.name}`,
    });
  }

  let ctaLabel = `Book Tickets · From ${formatCurrency(event.ticketPrice)}`;
  if (isPast) {
    ctaLabel = "Event Ended";
  } else if (soldOut) {
    ctaLabel = "Sold Out";
  } else if (!user) {
    ctaLabel = `Sign in to Book · From ${formatCurrency(event.ticketPrice)}`;
  }
  console.log(event);
  return (
    <View style={styles.wrapper}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <EventPosterImage event={event} style={styles.poster} />

        <View style={styles.badgeRow}>
          <Text style={styles.categoryBadge}>{event.category}</Text>
          <Text style={styles.availabilityText}>
            {isPast ? "Ended" : soldOut ? "Sold out" : `Tickets Available`}
          </Text>
        </View>

        <Text style={styles.title}>{event.name}</Text>

        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Release Date</Text>
            <Text style={styles.infoValue}>
              {formatEventDate(event.releaseDate ?? event.dateTime)}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Venue</Text>
            <Text style={styles.infoValue}>{event.venue}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Starting Price</Text>
            <Text style={styles.priceValue}>
              {formatCurrency(event.ticketPrice)}
            </Text>
          </View>
          {durationLabel ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Duration</Text>
              <Text style={styles.infoValue}>{durationLabel}</Text>
            </View>
          ) : null}
          {showtimesCount > 0 ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Showtimes</Text>
              <Text style={styles.infoValue}>
                {showtimesCount} {showtimesCount === 1 ? "slot" : "slots"}{" "}
                available
              </Text>
            </View>
          ) : null}
        </View>

        {event.description ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About This Event</Text>
            <Text style={styles.description}>{event.description}</Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Booking Policy</Text>
          <Text style={styles.description}>
            Instant digital confirmation. Confirmed bookings can be cancelled
            any time before the event start time from My Bookings.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          style={[styles.bookButton, unavailable && styles.disabled]}
          disabled={unavailable}
          onPress={handleBookPress}
        >
          <Text style={styles.bookButtonText}>{ctaLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 28,
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  poster: {
    width: "100%",
    height: 220,
    borderRadius: 16,
    backgroundColor: colors.surfaceElevated,
    marginBottom: 16,
  },
  badgeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  categoryBadge: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  availabilityText: {
    color: colors.success,
    fontSize: 12,
    fontWeight: "600",
  },
  title: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: "700",
    marginBottom: 14,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  infoLabel: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "600",
  },
  infoValue: {
    flex: 1,
    textAlign: "right",
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
  priceValue: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "700",
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 6,
  },
  description: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  bookButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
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

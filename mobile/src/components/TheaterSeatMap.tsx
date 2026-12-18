import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import type { SeatItem } from '../types/api';
import { formatCurrency, groupSeatsByRow } from '../utils/booking';

interface TheaterSeatMapProps {
  seats: SeatItem[];
  selectedSeatIds: string[];
  fallbackPrice: string | number;
  currentUserId?: string;
  onToggleSeat: (seat: SeatItem) => void;
}

interface TierSection {
  tierName: string;
  price: number;
  rows: Array<{ rowLabel: string; seats: SeatItem[] }>;
}

function buildTierSections(
  seats: SeatItem[],
  fallbackPrice: string | number,
): TierSection[] {
  const hasTiers = seats.some((s) => Boolean(s.tier?.name));
  if (!hasTiers) {
    return [
      {
        tierName: '',
        price: Number(fallbackPrice) || 0,
        rows: groupSeatsByRow(seats),
      },
    ];
  }

  const byTier = new Map<string, { price: number; seats: SeatItem[] }>();
  for (const seat of seats) {
    const tierName = seat.tier?.name ?? 'Standard';
    const price = Number(seat.price ?? seat.tier?.price ?? fallbackPrice) || 0;
    const existing = byTier.get(tierName);
    if (existing) {
      existing.seats.push(seat);
    } else {
      byTier.set(tierName, { price, seats: [seat] });
    }
  }

  return Array.from(byTier.entries()).map(([tierName, group]) => ({
    tierName,
    price: group.price,
    rows: groupSeatsByRow(group.seats),
  }));
}

export function TheaterSeatMap({
  seats,
  selectedSeatIds,
  fallbackPrice,
  currentUserId,
  onToggleSeat,
}: TheaterSeatMapProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const sections = useMemo(
    () => buildTierSections(seats, fallbackPrice),
    [seats, fallbackPrice],
  );

  const selectedSet = useMemo(() => new Set(selectedSeatIds), [selectedSeatIds]);

  return (
    <View style={styles.container}>
      {/* Screen Arc */}
      <View style={styles.screenWrapper}>
        <View style={styles.screenArc}>
          <Text style={styles.screenText}>SCREEN THIS WAY</Text>
        </View>
        <View style={styles.screenGlow} />
      </View>

      {/* Legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendBox, styles.seatAvailable]} />
          <Text style={styles.legendText}>Available</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendBox, styles.seatSelected]} />
          <Text style={styles.legendText}>Selected</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendBox, styles.seatHeld]} />
          <Text style={styles.legendText}>Held</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendBox, styles.seatBooked]} />
          <Text style={styles.legendText}>Booked</Text>
        </View>
      </View>

      {/* Tier Sections & Rows */}
      <View style={styles.sections}>
        {sections.map((section) => (
          <View key={section.tierName || 'default'} style={styles.section}>
            {section.tierName ? (
              <Text style={styles.tierHeader}>
                {section.tierName} · {formatCurrency(section.price)}
              </Text>
            ) : null}

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.rowsContainer}>
                {section.rows.map((row) => {
                  const mid = Math.ceil(row.seats.length / 2);
                  const left = row.seats.slice(0, mid);
                  const right = row.seats.slice(mid);

                  const renderSeat = (seat: SeatItem) => {
                    const isSelected = selectedSet.has(seat.id);
                    const isHeldByOther =
                      seat.status === 'HELD' && seat.heldByUserId !== currentUserId;
                    const isBooked = seat.status === 'BOOKED';
                    const disabled = isBooked || isHeldByOther;

                    return (
                      <Pressable
                        key={seat.id}
                        disabled={disabled}
                        onPress={() => onToggleSeat(seat)}
                        style={[
                          styles.seatBox,
                          styles.seatAvailable,
                          isHeldByOther && styles.seatHeld,
                          isBooked && styles.seatBooked,
                          isSelected && styles.seatSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.seatText,
                            disabled && styles.seatTextMuted,
                            isSelected && styles.seatTextSelected,
                          ]}
                        >
                          {isBooked ? '×' : seat.seatNumber}
                        </Text>
                      </Pressable>
                    );
                  };

                  return (
                    <View key={row.rowLabel} style={styles.seatRow}>
                      <Text style={styles.rowLabel}>{row.rowLabel}</Text>
                      <View style={styles.seatHalf}>{left.map(renderSeat)}</View>
                      {right.length > 0 ? (
                        <>
                          <View style={styles.aisle} />
                          <View style={styles.seatHalf}>{right.map(renderSeat)}</View>
                        </>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        ))}
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  container: {
    marginTop: 12,
  },
  screenWrapper: {
    alignItems: 'center',
    marginBottom: 16,
  },
  screenArc: {
    width: '82%',
    height: 38,
    borderTopWidth: 2,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.55)',
    borderBottomLeftRadius: 999,
    borderBottomRightRadius: 999,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.5,
  },
  screenGlow: {
    marginTop: 5,
    width: '62%',
    height: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(245, 158, 11, 0.35)',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 14,
    marginBottom: 18,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendBox: {
    width: 14,
    height: 14,
    borderRadius: 4,
    borderWidth: 1,
  },
  legendText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  sections: {
    gap: 18,
  },
  section: {
    gap: 8,
  },
  tierHeader: {
    textAlign: 'center',
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  rowsContainer: {
    gap: 8,
    paddingVertical: 4,
  },
  seatRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowLabel: {
    width: 28,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  seatHalf: {
    flexDirection: 'row',
    gap: 6,
  },
  aisle: {
    width: 18,
  },
  seatBox: {
    width: 32,
    height: 32,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatAvailable: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.border,
  },
  seatSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  seatHeld: {
    backgroundColor: 'rgba(234, 179, 8, 0.16)',
    borderColor: 'rgba(234, 179, 8, 0.5)',
    opacity: 0.65,
  },
  seatBooked: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    opacity: 0.38,
  },
  seatText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  seatTextMuted: {
    color: colors.textMuted,
  },
  seatTextSelected: {
    color: colors.primaryText,
  },
  });
}

import React, { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ApiError } from '../api/client';
import {
  bookSeatMapTicketsApi,
  bookTierOnlyTicketsApi,
  fetchEventById,
} from '../api/events';
import { EventPosterImage } from '../components/EventPosterImage';
import { SkeletonBox } from '../components/Skeleton';
import { useTheme } from '../context/ThemeContext';
import type { AppStackParamList } from '../navigation/types';
import type { ThemeColors } from '../theme/colors';
import {
  formatCurrency,
  formatEventDate,
  formatPaymentModeLabel,
} from '../utils/booking';
import type { BookingItem } from '../types/api';

type PaymentModeOption = 'CARD' | 'UPI' | 'NET_BANKING' | 'WALLET';

const PAYMENT_OPTIONS: Array<{
  mode: PaymentModeOption;
  label: string;
  placeholder: string;
  defaultDetails: string;
}> = [
  { mode: 'CARD', label: 'Card', placeholder: 'e.g. Visa •••• 4242', defaultDetails: 'Visa •••• 4242' },
  { mode: 'UPI', label: 'UPI', placeholder: 'e.g. name@upi', defaultDetails: 'tada@okaxis' },
  { mode: 'NET_BANKING', label: 'Net Banking', placeholder: 'e.g. HDFC NetBanking', defaultDetails: 'HDFC NetBanking' },
  { mode: 'WALLET', label: 'Wallet', placeholder: 'e.g. Tada Wallet', defaultDetails: 'Tada Wallet' },
];

type Props = NativeStackScreenProps<AppStackParamList, 'Checkout'>;

export function CheckoutScreen({ route, navigation }: Props) {
  const {
    eventId,
    showtimeId,
    hallName,
    language,
    dateTime,
    seatingMode,
    selectedSeatIds = [],
    selectedSeatLabels = [],
    holdExpiresAt,
    tierId,
    tierName,
    tickets = 1,
    unitPrice,
    totalAmount,
  } = route.params;

  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const queryClient = useQueryClient();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => setKeyboardHeight(e.endCoordinates.height),
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardHeight(0),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentModeOption>('CARD');
  const [paymentDetails, setPaymentDetails] = useState<string>('Visa •••• 4242');

  const eventQuery = useQuery({
    queryKey: ['event', eventId],
    queryFn: () => fetchEventById(eventId),
  });

  const [secondsLeft, setSecondsLeft] = useState<number | null>(() => {
    if (!holdExpiresAt) return null;
    return Math.max(0, Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!holdExpiresAt || confirmedBooking) return;
    const timer = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
    }, 1000);
    return () => clearInterval(timer);
  }, [holdExpiresAt, confirmedBooking]);

  function handleSelectPaymentMode(option: (typeof PAYMENT_OPTIONS)[number]) {
    setPaymentMode(option.mode);
    setPaymentDetails(option.defaultDetails);
  }

  const confirmMutation = useMutation({
    mutationFn: async () => {
      const payment = {
        paymentMode,
        paymentDetails: paymentDetails.trim() || undefined,
      };
      if (seatingMode === 'SEAT_MAP') {
        return bookSeatMapTicketsApi(eventId, showtimeId, selectedSeatIds, payment);
      }
      if (!tierId) {
        throw new Error('Missing ticket tier.');
      }
      return bookTierOnlyTicketsApi(eventId, {
        showtimeId,
        tierId,
        tickets,
        ...payment,
      });
    },
    onSuccess: async (booking) => {
      setConfirmedBooking(booking);
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      await queryClient.invalidateQueries({ queryKey: ['event-seats', eventId] });
      await queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Unable to confirm booking.';
      Alert.alert('Checkout Error', msg);
    },
  });

  const event = eventQuery.data;
  if (eventQuery.isLoading || !event) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <SkeletonBox width={130} height={26} style={{ marginBottom: 8 }} />
        <SkeletonBox width="70%" height={14} style={{ marginBottom: 16 }} />
        <View style={styles.card}>
          <View style={styles.eventHeader}>
            <SkeletonBox width={64} height={82} borderRadius={10} />
            <View style={styles.eventMeta}>
              <SkeletonBox width="80%" height={18} />
              <SkeletonBox width="55%" height={14} style={{ marginTop: 6 }} />
              <SkeletonBox width="65%" height={14} style={{ marginTop: 4 }} />
            </View>
          </View>
          <View style={styles.divider} />
          <SkeletonBox width="100%" height={18} />
          <SkeletonBox width="75%" height={18} />
          <View style={styles.divider} />
          <SkeletonBox width="100%" height={22} />
        </View>
      </ScrollView>
    );
  }

  const seatDisplay =
    selectedSeatLabels.length > 0 ? selectedSeatLabels.join(', ') : selectedSeatIds.join(', ');
  const ticketCount = seatingMode === 'SEAT_MAP' ? selectedSeatIds.length : tickets;
  const holdExpired = seatingMode === 'SEAT_MAP' && secondsLeft === 0;

  if (confirmedBooking) {
    const txnTimestamp =
      confirmedBooking.transactionAt ??
      confirmedBooking.bookedAt ??
      confirmedBooking.createdAt;
    return (
      <View style={styles.container}>
        <View style={styles.confirmedCard}>
          <View style={styles.confirmedBadge}>
            <Text style={styles.confirmedBadgeText}>TICKETS LOCKED IN</Text>
          </View>
          <Text style={styles.confirmedTitle}>Booking Confirmed!</Text>
          <Text style={styles.confirmedBody}>
            {seatingMode === 'SEAT_MAP'
              ? `Booked ${ticketCount} seat(s) (${seatDisplay}) for ${event.name}.`
              : `Booked ${ticketCount} ${tierName ?? ''} ticket(s) for ${event.name}.`}
          </Text>
          <Text style={styles.confirmedTotal}>
            Total Paid: {formatCurrency(confirmedBooking.totalPrice)}
          </Text>
          <Text style={styles.confirmedTxnMeta}>
            Txn ID: {confirmedBooking.transactionId ?? confirmedBooking.id}
          </Text>
          <Text style={styles.confirmedTxnMeta}>
            {formatEventDate(txnTimestamp)} · {formatPaymentModeLabel(confirmedBooking.paymentMode)}
            {confirmedBooking.paymentDetails ? ` (${confirmedBooking.paymentDetails})` : ''}
          </Text>

          <Pressable
            style={styles.primaryButton}
            onPress={() => navigation.navigate('MainTabs', { screen: 'MyBookings' })}
          >
            <Text style={styles.primaryButtonText}>View My Bookings</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryButton}
            onPress={() => navigation.navigate('MainTabs', { screen: 'Events' })}
          >
            <Text style={styles.secondaryButtonText}>Browse More Events</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 24}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          keyboardHeight > 0 && { paddingBottom: keyboardHeight + 48 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
      <Text style={styles.heading}>Checkout</Text>
      <Text style={styles.subheading}>Review your booking details before confirming.</Text>

      <View style={styles.card}>
        <View style={styles.eventHeader}>
          <EventPosterImage event={event} style={styles.thumb} />
          <View style={styles.eventMeta}>
            <Text style={styles.eventName}>{event.name}</Text>
            <Text style={styles.metaText}>{hallName ?? event.venue}</Text>
            <Text style={styles.metaText}>
              {formatEventDate(dateTime)}
              {language ? ` · ${language}` : ''}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {seatingMode === 'SEAT_MAP' ? (
          <>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Selected Seats ({ticketCount})</Text>
              <Text style={styles.detailValue}>{seatDisplay}</Text>
            </View>

            {secondsLeft !== null ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Seat Hold Timer</Text>
                <Text style={[styles.timerValue, holdExpired && styles.timerExpired]}>
                  {holdExpired
                    ? 'Hold expired'
                    : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')} remaining`}
                </Text>
              </View>
            ) : null}
          </>
        ) : (
          <>
            {tierName ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Ticket Tier</Text>
                <Text style={styles.detailValue}>{tierName}</Text>
              </View>
            ) : null}
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Tickets</Text>
              <Text style={styles.detailValue}>{ticketCount}</Text>
            </View>
            {unitPrice !== undefined ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Price per ticket</Text>
                <Text style={styles.detailValue}>{formatCurrency(unitPrice)}</Text>
              </View>
            ) : null}
          </>
        )}

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <Text style={styles.totalLabel}>Total Payable</Text>
          <Text style={styles.totalValue}>{formatCurrency(totalAmount)}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.paymentHeading}>Payment Mode</Text>
        <View style={styles.paymentModeRow}>
          {PAYMENT_OPTIONS.map((option) => {
            const active = option.mode === paymentMode;
            return (
              <Pressable
                key={option.mode}
                style={[styles.paymentChip, active && styles.paymentChipActive]}
                onPress={() => handleSelectPaymentMode(option)}
              >
                <Text
                  style={[
                    styles.paymentChipText,
                    active && styles.paymentChipTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.paymentDetailsLabel}>
          {paymentMode === 'CARD' ? 'Card Details' : 'Account / Payment Details'}
        </Text>
        <TextInput
          style={styles.paymentInput}
          value={paymentDetails}
          onChangeText={setPaymentDetails}
          onFocus={() => {
            requestAnimationFrame(() => {
              scrollRef.current?.scrollToEnd({ animated: true });
            });
          }}
          placeholder={
            PAYMENT_OPTIONS.find((opt) => opt.mode === paymentMode)?.placeholder ??
            'Enter payment details'
          }
          placeholderTextColor={colors.textMuted}
        />
      </View>

      <Pressable
        style={[
          styles.primaryButton,
          (confirmMutation.isPending || holdExpired) && styles.disabled,
        ]}
        disabled={confirmMutation.isPending || holdExpired}
        onPress={() => confirmMutation.mutate()}
      >
        {confirmMutation.isPending ? (
          <ActivityIndicator color={colors.primaryText} />
        ) : (
          <Text style={styles.primaryButtonText}>
            {holdExpired
              ? 'Hold Expired — Go Back'
              : `Confirm & Pay · ${formatCurrency(totalAmount)}`}
          </Text>
        )}
      </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
  },
  content: {
    paddingBottom: 120,
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '700',
  },
  subheading: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 16,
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
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  thumb: {
    width: 64,
    height: 82,
    borderRadius: 10,
    backgroundColor: colors.surfaceElevated,
  },
  eventMeta: {
    flex: 1,
    gap: 3,
  },
  eventName: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  metaText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  detailLabel: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  detailValue: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  timerValue: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  timerExpired: {
    color: colors.danger,
  },
  totalLabel: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  totalValue: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 18,
    width: '100%',
  },
  primaryButtonText: {
    color: colors.primaryText,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
    width: '100%',
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.5,
  },
  confirmedCard: {
    marginTop: 24,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.45)',
    padding: 24,
    alignItems: 'center',
  },
  confirmedBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 12,
  },
  confirmedBadgeText: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  confirmedTitle: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 8,
  },
  confirmedBody: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 10,
  },
  confirmedTotal: {
    color: colors.primary,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 8,
  },
  confirmedTxnMeta: {
    color: colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 4,
  },
  paymentHeading: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  paymentModeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  paymentChip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  paymentChipActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(139, 92, 246, 0.18)',
  },
  paymentChipText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  paymentChipTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  paymentDetailsLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  paymentInput: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontSize: 14,
  },
  });
}

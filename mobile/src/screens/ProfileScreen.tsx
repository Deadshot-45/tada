import React, { useMemo } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { fetchMyBookingsPage } from '../api/bookings';
import { DEFAULT_API_BASE_URL } from '../api/config';
import { SkeletonBox } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { AppStackParamList } from '../navigation/types';
import type { ThemeColors } from '../theme/colors';

function getInitials(name?: string): string {
  if (!name?.trim()) return 'T';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileScreen() {
  const { user, logout } = useAuth();
  const { isDark, colors, toggleTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();

  const bookingsQuery = useQuery({
    queryKey: ['bookings'],
    queryFn: () => fetchMyBookingsPage({ page: 1, limit: 50 }),
    enabled: Boolean(user),
  });

  const bookings = bookingsQuery.data?.bookings ?? [];
  const confirmedCount = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const cancelledCount = bookings.filter((b) => b.status === 'CANCELLED').length;
  const totalCount = bookingsQuery.data?.pagination.total ?? bookings.length;

  function handleSignOutPress() {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of Tada?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => void logout() },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {user ? (
        <>
          {/* Profile Hero Card */}
          <View style={styles.heroCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(user.name)}</Text>
            </View>
            <View style={styles.heroInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {user.name}
                </Text>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>{user.role}</Text>
                </View>
              </View>
              <Text style={styles.email} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          </View>

          {/* Booking Stats Strip */}
          <Pressable
            style={styles.statsCard}
            onPress={() => navigation.navigate('MainTabs', { screen: 'MyBookings' })}
          >
            {bookingsQuery.isLoading ? (
              <View style={styles.statsRow}>
                <SkeletonBox width="28%" height={44} />
                <SkeletonBox width="28%" height={44} />
                <SkeletonBox width="28%" height={44} />
              </View>
            ) : (
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{totalCount}</Text>
                  <Text style={styles.statLabel}>Bookings</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: colors.success }]}>
                    {confirmedCount}
                  </Text>
                  <Text style={styles.statLabel}>Confirmed</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: colors.textSecondary }]}>
                    {cancelledCount}
                  </Text>
                  <Text style={styles.statLabel}>Cancelled</Text>
                </View>
              </View>
            )}
          </Pressable>
        </>
      ) : (
        /* Guest Welcome Card */
        <View style={styles.guestCard}>
          <View style={styles.guestIconWrap}>
            <Ionicons name="person-outline" size={28} color={colors.primary} />
          </View>
          <Text style={styles.guestTitle}>Welcome to Tada</Text>
          <Text style={styles.guestSubtitle}>
            Sign in to book seats, access your QR ticket passes, and manage reservations.
          </Text>
          <View style={styles.guestActions}>
            <Pressable
              style={styles.primaryButton}
              onPress={() => navigation.navigate('Login')}
            >
              <Text style={styles.primaryButtonText}>Sign In</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryButton}
              onPress={() => navigation.navigate('Register')}
            >
              <Text style={styles.secondaryButtonText}>Create Account</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Quick Navigation */}
      <View style={styles.menuCard}>
        <Text style={styles.sectionLabel}>Quick Access</Text>

        <Pressable
          style={styles.menuRow}
          onPress={() => navigation.navigate('MainTabs', { screen: 'Events' })}
        >
          <View style={styles.menuLeft}>
            <Ionicons name="calendar-outline" size={20} color={colors.primary} />
            <Text style={styles.menuText}>Browse Live Events</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        {user ? (
          <>
            <View style={styles.menuDivider} />
            <Pressable
              style={styles.menuRow}
              onPress={() => navigation.navigate('MainTabs', { screen: 'MyBookings' })}
            >
              <View style={styles.menuLeft}>
                <Ionicons name="ticket-outline" size={20} color={colors.primary} />
                <Text style={styles.menuText}>My Tickets & QR Passes</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          </>
        ) : null}
      </View>

      {/* Appearance */}
      <View style={styles.menuCard}>
        <Text style={styles.sectionLabel}>Appearance</Text>
        <View style={styles.menuRow}>
          <View style={styles.menuLeft}>
            <Ionicons
              name={isDark ? 'moon-outline' : 'sunny-outline'}
              size={20}
              color={colors.primary}
            />
            <Text style={styles.menuText}>{isDark ? 'Dark Mode' : 'Light Mode'}</Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={() => void toggleTheme()}
            trackColor={{ false: colors.surfaceElevated, true: 'rgba(245, 158, 11, 0.45)' }}
            thumbColor={isDark ? colors.primary : colors.textMuted}
          />
        </View>
      </View>

      {/* App & Connection */}
      <View style={styles.menuCard}>
        <Text style={styles.sectionLabel}>App & Connection</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Version</Text>
          <Text style={styles.infoValue}>1.0.0</Text>
        </View>
        <View style={styles.menuDivider} />
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>API Server</Text>
          <Text style={styles.infoValue} numberOfLines={1}>
            {DEFAULT_API_BASE_URL}
          </Text>
        </View>
      </View>

      {user ? (
        <Pressable style={styles.logoutButton} onPress={handleSignOutPress}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={styles.logoutText}>Sign Out</Text>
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
    paddingBottom: 96,
    gap: 14,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.primary,
    fontSize: 20,
    fontWeight: '800',
  },
  heroInfo: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '700',
    flexShrink: 1,
  },
  roleBadge: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  roleBadgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  email: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  statsCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    color: colors.primary,
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.border,
  },
  guestCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignItems: 'center',
  },
  guestIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  guestTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  guestSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 16,
  },
  guestActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  primaryButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: colors.primaryText,
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  menuCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  menuDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  infoLabel: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  infoValue: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  logoutButton: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  logoutText: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '700',
  },
  });
}

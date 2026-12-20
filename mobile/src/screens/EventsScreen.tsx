import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { fetchEventsPage, fetchFeaturedEvents } from '../api/events';
import { EventPosterImage } from '../components/EventPosterImage';
import { LocationPickerModal } from '../components/LocationPickerModal';
import { SkeletonBox } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useUserLocation } from '../context/LocationContext';
import { useTheme } from '../context/ThemeContext';
import { useDebounce } from '../hooks/useDebounce';
import type { AppStackParamList } from '../navigation/types';
import type { ThemeColors } from '../theme/colors';
import type { EventItem } from '../types/api';
import { formatCurrency, formatDuration, formatEventDate } from '../utils/booking';
import { filterEventsByCity, formatLocationLabel } from '../utils/location';

const CATEGORIES = [
  { label: 'All', value: 'All' },
  { label: 'MOVIE', value: 'Movie' },
  { label: 'CONCERT', value: 'Concert' },
  { label: 'TECH', value: 'Tech' },
  { label: 'SPORTS', value: 'Sports' },
  { label: 'THEATRE', value: 'Theatre' },
  { label: 'CONFERENCE', value: 'Conference' },
] as const;

const BRAND_ORANGE = '#ff5a26';
const SPOTLIGHT_TEAL = '#10b981';

export function EventsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { isDark, colors, toggleTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { location } = useUserLocation();

  const listRef = useRef<FlatList<EventItem>>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [locationModalVisible, setLocationModalVisible] = useState(false);
  const [search, setSearch] = useState('');
  const [venueFilter, setVenueFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [heroIndex, setHeroIndex] = useState(0);

  const debouncedSearch = useDebounce(search.trim(), 350);
  const debouncedVenue = useDebounce(venueFilter.trim(), 350);
  const debouncedMinPrice = useDebounce(minPrice.trim(), 350);
  const debouncedMaxPrice = useDebounce(maxPrice.trim(), 350);
  const debouncedCategory = useDebounce(selectedCategory, 250);

  const selectedCity = location?.filterByCity ? location.city.trim() : '';

  const featuredQuery = useQuery({
    queryKey: ['events', 'featured', selectedCity],
    queryFn: () => fetchFeaturedEvents(5, selectedCity || undefined),
  });

  const effectiveVenue = debouncedVenue || selectedCity;

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: [
      'events',
      debouncedSearch,
      effectiveVenue,
      debouncedCategory,
      debouncedMinPrice,
      debouncedMaxPrice,
    ],
    queryFn: () =>
      fetchEventsPage(
        {
          name: debouncedSearch || undefined,
          venue: effectiveVenue || undefined,
          category: debouncedCategory === 'All' ? undefined : debouncedCategory.toUpperCase(),
          minPrice: debouncedMinPrice || undefined,
          maxPrice: debouncedMaxPrice || undefined,
        },
        { page: 1, limit: 30 },
      ),
  });

  const rawEvents = data?.events ?? [];
  const events = selectedCity ? filterEventsByCity(rawEvents, selectedCity) : rawEvents;
  const heroEvents = featuredQuery.data?.length ? featuredQuery.data : events.slice(0, 3);

  useEffect(() => {
    if (heroEvents.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroEvents.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroEvents.length]);

  const hasActiveFilters = Boolean(
    debouncedSearch ||
      debouncedVenue ||
      debouncedMinPrice ||
      debouncedMaxPrice ||
      debouncedCategory !== 'All',
  );
  const under50Active = maxPrice.trim() === '50';
  const showHero = !hasActiveFilters && heroEvents.length > 0;
  const activeHero = showHero ? heroEvents[heroIndex % heroEvents.length] : null;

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

  function scrollInputsToTop() {
    const offset = activeHero ? 430 : 0;
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({ offset, animated: true });
    });
  }

  const headerContent = (
    <View>
      {activeHero ? (
        <View style={styles.heroCard}>
          <EventPosterImage event={activeHero} style={styles.heroImage} />
          {/* Layered dark scrim for crisp text legibility */}
          <View style={styles.heroTopScrim} />
          <View style={styles.heroBottomScrim} />

          <View style={styles.heroOverlay}>
            <View style={styles.heroBadgesRow}>
              <View style={styles.heroTag}>
                <Ionicons name="sparkles" size={12} color="#ffffff" />
                <Text style={styles.heroTagText}>
                  {activeHero.spotlightTag?.replace('_', ' ') ?? 'FEATURED'}
                </Text>
              </View>

              <View style={styles.heroDatePill}>
                <View style={styles.heroDateDot} />
                <Text style={styles.heroDateText} numberOfLines={1}>
                  {formatEventDate(activeHero.dateTime)}
                </Text>
              </View>
            </View>

            <Text style={styles.heroTitle} numberOfLines={2}>
              {activeHero.name}
            </Text>

            <Text style={styles.heroMeta} numberOfLines={1}>
              {activeHero.category.toUpperCase()}
              {'  |  '}
              {activeHero.venue}
            </Text>

            {activeHero.description ? (
              <Text style={styles.heroDescription} numberOfLines={2}>
                {activeHero.description}
              </Text>
            ) : null}

            <View style={styles.heroActions}>
              <Pressable
                style={styles.heroPrimaryBtn}
                onPress={() => {
                  if (!user) {
                    navigation.navigate('Login');
                    return;
                  }
                  navigation.navigate('CinemaHalls', {
                    eventId: activeHero.id,
                    title: `Cinema Halls · ${activeHero.name}`,
                  });
                }}
              >
                <Text style={styles.heroPrimaryText}>Book now</Text>
              </Pressable>

              <Pressable
                style={styles.heroSecondaryBtn}
                onPress={() =>
                  navigation.navigate('EventDetail', {
                    eventId: activeHero.id,
                    title: activeHero.name,
                  })
                }
              >
                <Text style={styles.heroSecondaryText}>View details</Text>
              </Pressable>
            </View>

            {heroEvents.length > 1 ? (
              <View style={styles.heroDots}>
                {heroEvents.map((ev, idx) => (
                  <Pressable
                    key={ev.id}
                    onPress={() => setHeroIndex(idx)}
                    style={[
                      styles.heroDot,
                      idx === heroIndex % heroEvents.length && styles.heroDotActive,
                    ]}
                  />
                ))}
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* All Events Heading + Search + Filter Pills */}
      <View style={styles.catalogHeader}>
        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionTitle}>All events</Text>
          {location ? (
            <Pressable
              style={styles.activeLocationChip}
              onPress={() => setLocationModalVisible(true)}
            >
              <Ionicons name="location-sharp" size={12} color={colors.primary} />
              <Text style={styles.activeLocationText} numberOfLines={1}>
                {formatLocationLabel(location)}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.searchPill}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            onFocus={scrollInputsToTop}
            placeholder="Search events by name..."
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.pillsWrap}>
          <Pressable
            style={[styles.pill, filtersOpen && styles.pillActive]}
            onPress={() => setFiltersOpen((prev) => !prev)}
          >
            <Ionicons
              name="options-outline"
              size={14}
              color={filtersOpen ? colors.surface : colors.textPrimary}
            />
            <Text style={[styles.pillText, filtersOpen && styles.pillTextActive]}>Filters</Text>
          </Pressable>

          {CATEGORIES.map((category) => {
            const active = selectedCategory === category.value;
            return (
              <Pressable
                key={category.value}
                style={[styles.pill, active && styles.pillActive]}
                onPress={() => setSelectedCategory(category.value)}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {category.label}
                </Text>
              </Pressable>
            );
          })}

          <Pressable
            style={[styles.pill, under50Active && styles.pillActive]}
            onPress={() => setMaxPrice((prev) => (prev.trim() === '50' ? '' : '50'))}
          >
            <Text style={[styles.pillText, under50Active && styles.pillTextActive]}>
              Under $50
            </Text>
          </Pressable>
        </View>

        {filtersOpen ? (
          <View style={styles.filtersPanel}>
            <TextInput
              style={styles.filterInput}
              value={venueFilter}
              onChangeText={setVenueFilter}
              onFocus={scrollInputsToTop}
              placeholder="Filter by venue..."
              placeholderTextColor={colors.textMuted}
            />
            <View style={styles.priceRow}>
              <TextInput
                style={[styles.filterInput, styles.priceInput]}
                value={minPrice}
                onChangeText={setMinPrice}
                onFocus={scrollInputsToTop}
                placeholder="Min $"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
              />
              <TextInput
                style={[styles.filterInput, styles.priceInput]}
                value={maxPrice}
                onChangeText={setMaxPrice}
                onFocus={scrollInputsToTop}
                placeholder="Max $"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
              />
              <Pressable
                style={styles.clearBtn}
                onPress={() => {
                  setSearch('');
                  setVenueFilter('');
                  setMinPrice('');
                  setMaxPrice('');
                  setSelectedCategory('All');
                }}
              >
                <Text style={styles.clearBtnText}>Clear</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );

  function renderEventCard({ item }: { item: EventItem }) {
    const duration = formatDuration(item.durationMinutes);
    return (
      <Pressable
        style={styles.card}
        onPress={() =>
          navigation.navigate('EventDetail', {
            eventId: item.id,
            title: item.name,
          })
        }
      >
        <EventPosterImage event={item} style={styles.poster} />

        <View style={styles.cardBody}>
          <View style={styles.rowBetween}>
            <Text style={styles.categoryBadge}>
              {item.category}
              {duration ? ` · ${duration}` : ''}
            </Text>
            <Text style={styles.price}>{formatCurrency(item.ticketPrice)}</Text>
          </View>

          <Text style={styles.eventName} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.metaText} numberOfLines={1}>
            {item.venue}
          </Text>
          <Text style={styles.metaText}>
            {formatEventDate(item.releaseDate || item.dateTime)}
          </Text>
        </View>
      </Pressable>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Custom Top Brand Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) }]}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Ionicons name="ticket-outline" size={18} color="#ffffff" />
          </View>
          <Text style={styles.brandTitle}>Tada</Text>
        </View>

        <View style={styles.topActions}>
          <Pressable
            style={[styles.iconButton, location?.filterByCity && styles.iconButtonActive]}
            onPress={() => setLocationModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Choose location"
          >
            <Ionicons
              name={location?.filterByCity ? 'location' : 'location-outline'}
              size={18}
              color={colors.primary}
            />
          </Pressable>

          <Pressable
            style={styles.iconButton}
            onPress={() => void toggleTheme()}
            accessibilityRole="button"
            accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <Ionicons
              name={isDark ? 'sunny-outline' : 'moon-outline'}
              size={18}
              color={colors.textPrimary}
            />
          </Pressable>
        </View>
      </View>

      {isLoading ? (
        <ScrollView contentContainerStyle={styles.listContent}>
          <SkeletonBox height={390} borderRadius={0} />
          <View style={styles.catalogHeader}>
            <SkeletonBox width={120} height={26} />
            <SkeletonBox height={44} borderRadius={999} style={{ marginTop: 12 }} />
          </View>
          {[0, 1].map((idx) => (
            <View key={idx} style={styles.card}>
              <SkeletonBox height={160} borderRadius={0} />
              <View style={styles.cardBody}>
                <View style={styles.rowBetween}>
                  <SkeletonBox width={70} height={14} />
                  <SkeletonBox width={55} height={16} />
                </View>
                <SkeletonBox width="80%" height={20} style={{ marginTop: 6 }} />
                <SkeletonBox width="60%" height={14} style={{ marginTop: 4 }} />
              </View>
            </View>
          ))}
        </ScrollView>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>Could not load events. Check your API connection.</Text>
          <Pressable style={styles.retryButton} onPress={() => void refetch()}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={events}
          keyExtractor={(item) => item.id}
          renderItem={renderEventCard}
          ListHeaderComponent={headerContent}
          contentContainerStyle={[
            styles.listContent,
            keyboardHeight > 0 && { paddingBottom: keyboardHeight + 120 },
          ]}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>No events matched your filters.</Text>
            </View>
          }
        />
      )}

      <LocationPickerModal
        visible={locationModalVisible}
        onClose={() => setLocationModalVisible(false)}
      />
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    container: {
      flex: 1,
      
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 10,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    brandIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: BRAND_ORANGE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandTitle: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    topActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconButtonActive: {
      borderColor: colors.primary,
      backgroundColor: 'rgba(245, 158, 11, 0.14)',
    },
    listContent: {
      paddingBottom: 96,
      gap: 14,
    },
    heroCard: {
      width: '100%',
      height: 430,
      overflow: 'hidden',
      backgroundColor: '#09090b',
    },
    heroImage: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      width: '100%',
      height: '100%',
    },
    heroTopScrim: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 120,
      backgroundColor: 'rgba(9, 9, 11, 0.25)',
    },
    heroBottomScrim: {
      position: 'absolute',
      top: 120,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(9, 9, 11, 0.68)',
    },
    heroOverlay: {
      flex: 1,
      paddingHorizontal: 18,
      paddingBottom: 22,
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    heroBadgesRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 12,
    },
    heroTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: SPOTLIGHT_TEAL,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    heroTagText: {
      color: '#ffffff',
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    heroDatePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(15, 23, 42, 0.72)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.18)',
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    heroDateDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#818cf8',
    },
    heroDateText: {
      color: '#f8fafc',
      fontSize: 11,
      fontWeight: '600',
    },
    heroTitle: {
      color: '#ffffff',
      fontSize: 26,
      fontWeight: '800',
      textAlign: 'center',
      letterSpacing: -0.4,
    },
    heroMeta: {
      color: '#e2e8f0',
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
      marginTop: 6,
    },
    heroDescription: {
      color: 'rgba(255, 255, 255, 0.85)',
      fontSize: 13,
      lineHeight: 19,
      textAlign: 'center',
      marginTop: 8,
      paddingHorizontal: 6,
    },
    heroActions: {
      width: '100%',
      gap: 10,
      marginTop: 18,
    },
    heroPrimaryBtn: {
      width: '100%',
      backgroundColor: '#ffffff',
      borderRadius: 999,
      paddingVertical: 14,
      alignItems: 'center',
    },
    heroPrimaryText: {
      color: '#0f172a',
      fontSize: 15,
      fontWeight: '700',
    },
    heroSecondaryBtn: {
      width: '100%',
      backgroundColor: 'rgba(9, 9, 11, 0.45)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.28)',
      borderRadius: 999,
      paddingVertical: 14,
      alignItems: 'center',
    },
    heroSecondaryText: {
      color: '#ffffff',
      fontSize: 15,
      fontWeight: '700',
    },
    heroDots: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 6,
      marginTop: 14,
    },
    heroDot: {
      width: 6,
      height: 6,
      borderRadius: 999,
      backgroundColor: 'rgba(255,255,255,0.35)',
    },
    heroDotActive: {
      width: 18,
      backgroundColor: '#ffffff',
    },
    catalogHeader: {
      paddingHorizontal: 16,
      paddingTop: 22,
      paddingBottom: 6,
    },
    sectionTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 14,
    },
    sectionTitle: {
      color: colors.textPrimary,
      fontSize: 24,
      fontWeight: '800',
      letterSpacing: -0.4,
    },
    activeLocationChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      maxWidth: '55%',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    activeLocationText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
      flexShrink: 1,
    },
    searchPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 16,
      paddingVertical: 11,
    },
    searchInput: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: 15,
      paddingVertical: 0,
    },
    pillsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 14,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    pillActive: {
      backgroundColor: isDark ? '#fafafa' : '#0f172a',
      borderColor: isDark ? '#fafafa' : '#0f172a',
    },
    pillText: {
      color: colors.textPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
    pillTextActive: {
      color: isDark ? '#0f172a' : '#ffffff',
    },
    filtersPanel: {
      marginTop: 12,
      gap: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 12,
    },
    filterInput: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
      color: colors.textPrimary,
      fontSize: 14,
    },
    priceRow: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
    },
    priceInput: {
      flex: 1,
    },
    clearBtn: {
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    clearBtnText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
    card: {
      marginHorizontal: 16,
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    poster: {
      width: '100%',
      height: 170,
      backgroundColor: colors.surfaceElevated,
    },
    cardBody: {
      padding: 14,
      gap: 4,
    },
    rowBetween: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    categoryBadge: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '700',
      textTransform: 'uppercase',
    },
    price: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    eventName: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '700',
    },
    metaText: {
      color: colors.textSecondary,
      fontSize: 13,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    errorText: {
      color: colors.danger,
      textAlign: 'center',
      marginBottom: 12,
    },
    retryButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 999,
    },
    retryText: {
      color: colors.primaryText,
      fontWeight: '700',
    },
    emptyWrap: {
      alignItems: 'center',
      paddingVertical: 32,
      paddingHorizontal: 24,
    },
    emptyText: {
      color: colors.textSecondary,
      fontSize: 15,
    },
  });
}

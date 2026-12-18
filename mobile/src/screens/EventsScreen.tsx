import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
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

const CATEGORIES = ['All', 'Movie', 'Concert', 'Tech', 'Sports', 'Theatre', 'Conference'] as const;

export function EventsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { location } = useUserLocation();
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
          category: debouncedCategory === 'All' ? undefined : debouncedCategory,
          minPrice: debouncedMinPrice || undefined,
          maxPrice: debouncedMaxPrice || undefined,
        },
        { page: 1, limit: 30 },
      ),
  });

  const rawEvents = data?.events ?? [];
  const events = selectedCity ? filterEventsByCity(rawEvents, selectedCity) : rawEvents;
  const heroEvents = (featuredQuery.data?.length ? featuredQuery.data : events.slice(0, 3));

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
  const showHero = !hasActiveFilters && heroEvents.length > 0;
  const activeHero = showHero ? heroEvents[heroIndex % heroEvents.length] : null;

  function renderHeroBanner() {
    if (!activeHero) return null;

    return (
      <View style={styles.heroCard}>
        <EventPosterImage event={activeHero} style={styles.heroImage} />
        <View style={styles.heroOverlay}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroTag}>
              <Text style={styles.heroTagText}>
                {activeHero.spotlightTag?.replace('_', ' ') ?? 'FEATURED'}
              </Text>
            </View>
            <Text style={styles.heroPrice}>
              From {formatCurrency(activeHero.ticketPrice)}
            </Text>
          </View>

          <Text style={styles.heroTitle} numberOfLines={2}>
            {activeHero.name}
          </Text>
          <Text style={styles.heroMeta} numberOfLines={1}>
            {activeHero.venue} · {formatEventDate(activeHero.dateTime)}
          </Text>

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
              <Text style={styles.heroPrimaryText}>Book Tickets</Text>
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
              <Text style={styles.heroSecondaryText}>Details</Text>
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
    );
  }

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
          <Text style={styles.metaText}>{formatEventDate(item.releaseDate || "N/A")}</Text>
          {/*<Text style={styles.seatsLeft}>
            {item.seatsAvailable} / {item.totalSeats} seats left
          </Text>*/}
        </View>
      </Pressable>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <Pressable
          style={styles.locationBar}
          onPress={() => setLocationModalVisible(true)}
        >
          <View style={styles.locationLeft}>
            <Ionicons name="location-sharp" size={16} color={colors.primary} />
            <Text style={styles.locationText} numberOfLines={1}>
              {formatLocationLabel(location)}
            </Text>
          </View>
          <View style={styles.locationRight}>
            {location?.filterByCity ? (
              <View style={styles.locationFilterBadge}>
                <Text style={styles.locationFilterBadgeText}>City Filter</Text>
              </View>
            ) : null}
            <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
          </View>
        </Pressable>

        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search events by name..."
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
          />
          <Pressable
            style={[styles.filterToggle, filtersOpen && styles.filterToggleActive]}
            onPress={() => setFiltersOpen((prev) => !prev)}
          >
            <Text style={[styles.filterToggleText, filtersOpen && styles.filterToggleTextActive]}>
              Filters
            </Text>
          </Pressable>
        </View>

        {filtersOpen ? (
          <View style={styles.filtersPanel}>
            <TextInput
              style={styles.filterInput}
              value={venueFilter}
              onChangeText={setVenueFilter}
              placeholder="Filter by venue..."
              placeholderTextColor={colors.textMuted}
            />
            <View style={styles.priceRow}>
              <TextInput
                style={[styles.filterInput, styles.priceInput]}
                value={minPrice}
                onChangeText={setMinPrice}
                placeholder="Min $"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
              />
              <TextInput
                style={[styles.filterInput, styles.priceInput]}
                value={maxPrice}
                onChangeText={setMaxPrice}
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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <Pressable
                key={category}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedCategory(category)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{category}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <ScrollView contentContainerStyle={styles.listContent}>
          {[0, 1, 2].map((idx) => (
            <View key={idx} style={styles.card}>
              <SkeletonBox height={150} borderRadius={0} />
              <View style={styles.cardBody}>
                <View style={styles.rowBetween}>
                  <SkeletonBox width={70} height={14} />
                  <SkeletonBox width={55} height={16} />
                </View>
                <SkeletonBox width="80%" height={20} style={{ marginTop: 6 }} />
                <SkeletonBox width="60%" height={14} style={{ marginTop: 4 }} />
                <SkeletonBox width="45%" height={14} style={{ marginTop: 4 }} />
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
          data={events}
          keyExtractor={(item) => item.id}
          renderItem={renderEventCard}
          ListHeaderComponent={renderHeroBanner}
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
              <Text style={styles.emptyText}>
                {selectedCity
                  ? `No events available in ${selectedCity}.`
                  : 'No events matched your filters.'}
              </Text>
            </View>
          }
        />
      )}
      <LocationPickerModal
        visible={locationModalVisible}
        onClose={() => setLocationModalVisible(false)}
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
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  locationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingVertical: 4,
  },
  locationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  locationText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  locationRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationFilterBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  locationFilterBadgeText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontSize: 15,
  },
  filterToggle: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  filterToggleActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  filterToggleText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  filterToggleTextActive: {
    color: colors.primary,
  },
  filtersPanel: {
    marginTop: 10,
    gap: 8,
  },
  filterInput: {
    backgroundColor: colors.surfaceElevated,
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
  chipsRow: {
    gap: 8,
    paddingTop: 10,
    paddingBottom: 4,
  },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.primaryText,
  },
  listContent: {
    paddingBottom: 96,
    gap: 14,
  },
  card: {
    marginHorizontal: 16,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  poster: {
    width: '100%',
    height: 150,
    backgroundColor: colors.surfaceElevated,
  },
  posterPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterPlaceholderText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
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
  seatsLeft: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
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
    borderRadius: 8,
  },
  retryText: {
    color: colors.primaryText,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 15,
  },
  heroCard: {
    width: '100%',
    padding: 0,
    borderRadius: 0,
    borderWidth: 0,
    overflow: 'hidden',
    height: 240,
    marginBottom: 20,
    backgroundColor: colors.surface,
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
  heroOverlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 9, 11, 0.62)',
    padding: 16,
    justifyContent: 'flex-end',
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  heroTag: {
    backgroundColor: 'rgba(245, 158, 11, 0.22)',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  heroTagText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroPrice: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  heroTitle: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '800',
  },
  heroMeta: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 12,
    marginTop: 3,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  heroPrimaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  heroPrimaryText: {
    color: colors.primaryText,
    fontSize: 13,
    fontWeight: '700',
  },
  heroSecondaryBtn: {
    backgroundColor: 'rgba(24, 24, 27, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  heroSecondaryText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  heroDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  heroDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  heroDotActive: {
    width: 18,
    backgroundColor: colors.primary,
  },
  });
}

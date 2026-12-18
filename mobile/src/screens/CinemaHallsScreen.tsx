import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { fetchEventById } from '../api/events';
import { SkeletonBox } from '../components/Skeleton';
import { useTheme } from '../context/ThemeContext';
import type { AppStackParamList } from '../navigation/types';
import type { ThemeColors } from '../theme/colors';
import {
  formatShowtimeOnly,
  getEventLanguages,
  groupShowtimesByDate,
  groupSlotsByCinemaHall,
} from '../utils/booking';

type Props = NativeStackScreenProps<AppStackParamList, 'CinemaHalls'>;

export function CinemaHallsScreen({ route, navigation }: Props) {
  const { eventId } = route.params;
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const eventQuery = useQuery({
    queryKey: ['event', eventId],
    queryFn: () => fetchEventById(eventId),
  });

  const event = eventQuery.data;
  const languages = useMemo(
    () => (event ? getEventLanguages(event.category) : ['English']),
    [event],
  );

  const [selectedLanguage, setSelectedLanguage] = useState<string>('English');
  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  useEffect(() => {
    if (languages.length > 0) {
      setSelectedLanguage(languages[0]);
      if (languages.length > 1) {
        setLanguageModalVisible(true);
      }
    }
  }, [languages]);

  const dateGroups = useMemo(
    () => groupShowtimesByDate(event?.showtimeSlots ?? []),
    [event?.showtimeSlots],
  );

  useEffect(() => {
    if (!selectedDateKey && dateGroups.length > 0) {
      setSelectedDateKey(dateGroups[0].dateKey);
    }
  }, [selectedDateKey, dateGroups]);

  const activeDateGroup = useMemo(
    () => dateGroups.find((g) => g.dateKey === selectedDateKey) ?? dateGroups[0] ?? null,
    [dateGroups, selectedDateKey],
  );

  const cinemaHalls = useMemo(() => {
    if (!event || !activeDateGroup) return [];
    return groupSlotsByCinemaHall(
      activeDateGroup.slots,
      event.venue,
      selectedLanguage,
      languages,
    );
  }, [event, activeDateGroup, selectedLanguage, languages]);

  if (eventQuery.isLoading || !event) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <SkeletonBox width="70%" height={24} style={{ marginBottom: 18 }} />
        <SkeletonBox width={90} height={16} style={{ marginBottom: 10 }} />
        <View style={[styles.rowGap, { flexDirection: 'row', marginBottom: 18 }]}>
          <SkeletonBox width={80} height={36} borderRadius={10} />
          <SkeletonBox width={80} height={36} borderRadius={10} />
          <SkeletonBox width={80} height={36} borderRadius={10} />
        </View>
        <SkeletonBox width={150} height={16} style={{ marginBottom: 10 }} />
        <View style={styles.hallCard}>
          <SkeletonBox width="55%" height={20} />
          <SkeletonBox width="35%" height={14} style={{ marginTop: 6, marginBottom: 12 }} />
          <View style={styles.slotsWrap}>
            <SkeletonBox width={88} height={46} borderRadius={10} />
            <SkeletonBox width={88} height={46} borderRadius={10} />
            <SkeletonBox width={88} height={46} borderRadius={10} />
          </View>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{event.name}</Text>

        {/* Language Selector */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Language</Text>
          {languages.length > 1 ? (
            <Pressable onPress={() => setLanguageModalVisible(true)}>
              <Text style={styles.changeLink}>Change</Text>
            </Pressable>
          ) : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowGap}>
          {languages.map((lang) => {
            const active = lang === selectedLanguage;
            return (
              <Pressable
                key={lang}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedLanguage(lang)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{lang}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Date Selector */}
        {dateGroups.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>Date</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowGap}>
              {dateGroups.map((group) => {
                const active = group.dateKey === activeDateGroup?.dateKey;
                return (
                  <Pressable
                    key={group.dateKey}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setSelectedDateKey(group.dateKey)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {group.dateLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}

        {/* Cinema Halls List */}
        <Text style={styles.sectionTitle}>Available Cinema Halls ({selectedLanguage})</Text>
        {cinemaHalls.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No available slots in {selectedLanguage} for this date.
            </Text>
          </View>
        ) : (
          cinemaHalls.map((hall) => (
            <View key={hall.hallName} style={styles.hallCard}>
              <Text style={styles.hallName}>{hall.hallName}</Text>
              <Text style={styles.hallMeta}>
                {hall.slots.length} {hall.slots.length === 1 ? 'showtime' : 'showtimes'} available
              </Text>

              <View style={styles.slotsWrap}>
                {hall.slots.map((slot) => (
                  <Pressable
                    key={slot.id}
                    style={styles.slotButton}
                    onPress={() =>
                      navigation.navigate('EventBooking', {
                        eventId: event.id,
                        title: hall.hallName,
                        initialShowtimeId: slot.id,
                        initialDateKey: activeDateGroup?.dateKey,
                        language: selectedLanguage,
                        hallName: hall.hallName,
                      })
                    }
                  >
                    <Text style={styles.slotTime}>{formatShowtimeOnly(slot.dateTime)}</Text>
                    <Text style={styles.slotAvail}>{slot.seatsAvailable} left</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Initial Language Prompt Modal */}
      <Modal
        visible={languageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLanguageModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Language</Text>
            <Text style={styles.modalSubtitle}>
              Choose a language to view available cinema halls and showtimes.
            </Text>
            <View style={styles.modalOptions}>
              {languages.map((lang) => {
                const active = lang === selectedLanguage;
                return (
                  <Pressable
                    key={lang}
                    style={[styles.modalOption, active && styles.modalOptionActive]}
                    onPress={() => {
                      setSelectedLanguage(lang);
                      setLanguageModalVisible(false);
                    }}
                  >
                    <Text style={[styles.modalOptionText, active && styles.modalOptionTextActive]}>
                      {lang}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
    paddingBottom: 32,
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 18,
    marginBottom: 10,
  },
  changeLink: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 10,
  },
  rowGap: {
    gap: 8,
  },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.primary,
  },
  hallCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  hallName: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  hallMeta: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12,
  },
  slotsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotButton: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  slotTime: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  slotAvail: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
  modalTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },
  modalSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: 16,
  },
  modalOptions: {
    gap: 10,
  },
  modalOption: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  modalOptionActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  modalOptionText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  modalOptionTextActive: {
    color: colors.primary,
  },
  });
}

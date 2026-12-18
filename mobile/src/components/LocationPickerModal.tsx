import React, { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useUserLocation } from '../context/LocationContext';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';

const POPULAR_CITIES = ['Indore', 'Mumbai', 'Bengaluru', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'] as const;

interface LocationPickerModalProps {
  visible: boolean;
  onClose: () => void;
}

export function LocationPickerModal({ visible, onClose }: LocationPickerModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const {
    location,
    isDetecting,
    detectCurrentLocation,
    setManualLocation,
    clearLocation,
  } = useUserLocation();

  const areaRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [cityInput, setCityInput] = useState(location?.city ?? '');
  const [areaInput, setAreaInput] = useState(location?.area ?? '');
  const [filterByCity, setFilterByCity] = useState(location?.filterByCity ?? true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setCityInput(location?.city ?? '');
      setAreaInput(location?.area ?? '');
      setFilterByCity(location?.filterByCity ?? true);
      setError(null);
    }
  }, [visible, location]);

  async function handleDetect() {
    setError(null);
    const result = await detectCurrentLocation();
    if (result.ok) {
      onClose();
    } else if (result.error) {
      setError(result.error);
    }
  }

  async function handleSave() {
    if (!cityInput.trim()) {
      setError('Please enter or select a city.');
      return;
    }
    await setManualLocation(cityInput, areaInput, filterByCity);
    onClose();
  }

  async function handleClear() {
    await clearLocation();
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollBackdrop}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Choose Location</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          <Pressable
            style={[styles.gpsButton, isDetecting && styles.disabled]}
            disabled={isDetecting}
            onPress={() => void handleDetect()}
          >
            {isDetecting ? (
              <ActivityIndicator color={colors.primary} size="small" />
            ) : (
              <Ionicons name="locate" size={18} color={colors.primary} />
            )}
            <Text style={styles.gpsButtonText}>
              {isDetecting ? 'Detecting City & Area...' : 'Use Current Location (GPS)'}
            </Text>
          </Pressable>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Text style={styles.sectionLabel}>Popular Cities</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {POPULAR_CITIES.map((city) => {
              const active = cityInput.trim().toLowerCase() === city.toLowerCase();
              return (
                <Pressable
                  key={city}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => {
                    setCityInput(city);
                    setAreaInput('');
                    setError(null);
                  }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{city}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.inputLabel}>City</Text>
          <TextInput
            style={styles.input}
            value={cityInput}
            onChangeText={setCityInput}
            placeholder="e.g. Bengaluru"
            placeholderTextColor={colors.textMuted}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => areaRef.current?.focus()}
          />

          <Text style={styles.inputLabel}>Area / Neighborhood (optional)</Text>
          <TextInput
            ref={areaRef}
            style={styles.input}
            value={areaInput}
            onChangeText={setAreaInput}
            placeholder="e.g. Indiranagar"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
            onSubmitEditing={() => void handleSave()}
          />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Filter events by this city</Text>
            <Switch
              value={filterByCity}
              onValueChange={setFilterByCity}
              trackColor={{ false: colors.surfaceElevated, true: 'rgba(245, 158, 11, 0.45)' }}
              thumbColor={filterByCity ? colors.primary : colors.textMuted}
            />
          </View>

          <View style={styles.actionsRow}>
            {location ? (
              <Pressable style={styles.clearBtn} onPress={() => void handleClear()}>
                <Text style={styles.clearBtnText}>Clear</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.saveBtn} onPress={() => void handleSave()}>
              <Text style={styles.saveBtnText}>Save Location</Text>
            </Pressable>
          </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  scrollBackdrop: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '700',
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    marginBottom: 12,
  },
  gpsButtonText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
  errorText: {
    color: colors.danger,
    fontSize: 12,
    marginBottom: 10,
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  chipsRow: {
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.primary,
  },
  inputLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontSize: 14,
    marginBottom: 12,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  switchLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  clearBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: colors.primaryText,
    fontSize: 14,
    fontWeight: '700',
  },
  });
}

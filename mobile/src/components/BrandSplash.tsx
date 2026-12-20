import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Branded black-and-orange loading view shown while local session/theme
 * state is hydrating, ensuring the root view never renders empty or white.
 */
export function BrandSplash() {
  return (
    <View style={styles.container}>
      <View style={styles.iconBadge}>
        <Ionicons name="ticket-outline" size={34} color="#ffffff" />
      </View>
      <Text style={styles.title}>Tada</Text>
      <ActivityIndicator size="small" color="#f59e0b" style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#ff5a26',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    color: '#fafafa',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  spinner: {
    marginTop: 22,
  },
});

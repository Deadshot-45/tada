export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  success: string;
  danger: string;
  warning: string;
  tabBlurBg: string;
}

export const darkColors: ThemeColors = {
  background: '#09090b',
  surface: '#18181b',
  surfaceElevated: '#27272a',
  border: '#3f3f46',
  textPrimary: '#fafafa',
  textSecondary: '#a1a1aa',
  textMuted: '#71717a',
  primary: '#f59e0b',
  primaryText: '#09090b',
  success: '#22c55e',
  danger: '#ef4444',
  warning: '#eab308',
  tabBlurBg: 'rgba(12, 12, 12, 0.65)',
};

export const lightColors: ThemeColors = {
  background: '#f1ede4',
  surface: '#faf8f5',
  surfaceElevated: '#e7e1d6',
  border: '#dcd5c7',
  textPrimary: '#0f172a',
  textSecondary: '#475569',
  textMuted: '#64748b',
  primary: '#d97706',
  primaryText: '#ffffff',
  success: '#16a34a',
  danger: '#dc2626',
  warning: '#ca8a04',
  tabBlurBg: 'rgba(250, 248, 245, 0.82)',
};

// Backwards-compatible default export
export const colors = darkColors;

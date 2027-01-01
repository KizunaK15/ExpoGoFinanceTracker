import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import { getSetting, setSetting } from '../db/queries';
import type { ThemeMode } from '../types/finance';

export interface ThemeColors {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  heroBg: string;
  heroBorder: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  onAccent: string;
  inputBg: string;
  inputBorder: string;
  modalOverlay: string;
  headerBg: string;
  tabBarBg: string;
  tabBarBorder: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
}

export const LIGHT_COLORS: ThemeColors = {
  isDark: false,
  bg: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFC',
  heroBg: '#0B1120',
  heroBorder: '#1E293B',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  text: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  accent: '#0284C7',
  accentSoft: '#E0F2FE',
  accentText: '#0369A1',
  onAccent: '#FFFFFF',
  inputBg: '#F8FAFC',
  inputBorder: '#CBD5E1',
  modalOverlay: 'rgba(15, 23, 42, 0.52)',
  headerBg: '#FFFFFF',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  success: '#059669',
  successSoft: '#D1FAE5',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
};

export const DARK_COLORS: ThemeColors = {
  isDark: true,
  bg: '#070D19',
  surface: '#0F172A',
  surfaceAlt: '#162033',
  heroBg: '#0B1120',
  heroBorder: 'rgba(56, 189, 248, 0.28)',
  border: '#1E293B',
  borderStrong: '#334155',
  text: '#F1F5F9',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  accent: '#38BDF8',
  accentSoft: 'rgba(56, 189, 248, 0.16)',
  accentText: '#7DD3FC',
  onAccent: '#061322',
  inputBg: '#162033',
  inputBorder: '#334155',
  modalOverlay: 'rgba(2, 6, 23, 0.72)',
  headerBg: '#0B1120',
  tabBarBg: '#0B1120',
  tabBarBorder: '#1E293B',
  danger: '#F87171',
  dangerSoft: 'rgba(248, 113, 113, 0.15)',
  success: '#34D399',
  successSoft: 'rgba(52, 211, 153, 0.15)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.15)',
};

interface ThemeContextValue {
  themeMode: ThemeMode;
  resolvedScheme: 'light' | 'dark';
  isDark: boolean;
  colors: ThemeColors;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  cycleThemeMode: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeMode: 'system',
  resolvedScheme: 'light',
  isDark: false,
  colors: LIGHT_COLORS,
  setThemeMode: async () => {},
  cycleThemeMode: async () => {},
});

const THEME_SETTING_KEY = 'theme_mode';

function isValidThemeMode(value: string): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    let mounted = true;
    getSetting(THEME_SETTING_KEY, 'system')
      .then((stored) => {
        if (!mounted) return;
        if (isValidThemeMode(stored)) {
          setThemeModeState(stored);
        }
      })
      .catch(() => {
        // Fallback aman ke default sistem jika settings belum siap
      });
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      await setSetting(THEME_SETTING_KEY, mode);
    } catch {
      // Tetap gunakan pilihan aktif di memori sesi
    }
  }, []);

  const cycleThemeMode = useCallback(async () => {
    const order: ThemeMode[] = ['system', 'light', 'dark'];
    const idx = order.indexOf(themeMode);
    const next = order[(idx + 1) % order.length];
    await setThemeMode(next);
  }, [themeMode, setThemeMode]);

  const resolvedScheme: 'light' | 'dark' =
    themeMode === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : themeMode;

  const isDark = resolvedScheme === 'dark';
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeMode,
      resolvedScheme,
      isDark,
      colors,
      setThemeMode,
      cycleThemeMode,
    }),
    [themeMode, resolvedScheme, isDark, colors, setThemeMode, cycleThemeMode]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

import { useCallback, useEffect, useState } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedScheme = 'light' | 'dark';
export type ThemeStyle = 'vaporwave' | 'studio';

const STORAGE_KEY = 'cadence:color-scheme';
const STYLE_KEY = 'cadence:theme-style';

function readStoredPreference(): ThemePreference {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore storage errors
  }
  return 'dark'; // Default to clean Vaporwave Dark
}

function readStoredStyle(): ThemeStyle {
  try {
    const val = localStorage.getItem(STYLE_KEY);
    if (val === 'studio' || val === 'vaporwave') return val;
  } catch {
    // ignore storage errors
  }
  return 'vaporwave';
}

function getSystemScheme(): ResolvedScheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyMetaColorScheme(pref: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', pref === 'system' ? 'light dark' : pref);
  }
}

function applyThemeStyle(style: ThemeStyle): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.style = style;
}

export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(readStoredPreference);
  const [themeStyle, setThemeStyleState] = useState<ThemeStyle>(readStoredStyle);
  const [systemScheme, setSystemScheme] = useState<ResolvedScheme>(getSystemScheme);

  useEffect(() => {
    applyMetaColorScheme(preference);
  }, [preference]);

  useEffect(() => {
    applyThemeStyle(themeStyle);
  }, [themeStyle]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemScheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next: ThemePreference =
          e.newValue === 'light' || e.newValue === 'dark' || e.newValue === 'system'
            ? e.newValue
            : 'dark';
        setPreferenceState(next);
        applyMetaColorScheme(next);
      } else if (e.key === STYLE_KEY) {
        const nextStyle: ThemeStyle = e.newValue === 'studio' ? 'studio' : 'vaporwave';
        setThemeStyleState(nextStyle);
        applyThemeStyle(nextStyle);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    applyMetaColorScheme(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const setThemeStyle = useCallback((next: ThemeStyle) => {
    setThemeStyleState(next);
    applyThemeStyle(next);
    try {
      localStorage.setItem(STYLE_KEY, next);
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const resolvedScheme: ResolvedScheme = preference === 'system' ? systemScheme : preference;

  return {
    preference,
    resolvedScheme,
    systemScheme,
    themeStyle,
    setPreference,
    setThemeStyle,
  };
}

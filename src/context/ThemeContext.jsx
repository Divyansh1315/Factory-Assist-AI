import { createContext, useState, useEffect, useCallback, useContext } from 'react';

const STORAGE_KEY = 'fa_theme';

export const ThemeContext = createContext(null);

/**
 * ThemeProvider — manages dark/light mode.
 * Persists preference to localStorage and applies a `dark` class to <html>.
 */
export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return stored === 'dark';
    // Respect OS preference as default
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  // Apply/remove the `dark` class on <html> whenever theme changes
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_KEY, isDark ? 'dark' : 'light');
  }, [isDark]);

  const toggleTheme = useCallback(() => {
    setIsDark(prev => !prev);
  }, []);

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * Hook to access theme state and toggle
 * @returns {{ isDark: boolean, toggleTheme: () => void }}
 */
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

import type { ThemeConfig } from 'antd';
import { theme as antdTheme } from 'antd';

/**
 * WorkNest Solid Blue Design System palette (no purple, no gradient).
 * Primary: #2457C5 · Secondary Blue: #3185F5 · Navy: #14284B · Text: #172B4D · Muted: #64748B
 */
export const colors = {
  primary: {
    50: '#EEF3FC',
    100: '#DCE6F8',
    200: '#BDD3F5',
    300: '#8AB5F0',
    400: '#3185F5',
    500: '#2457C5',
    600: '#1E49A8',
    700: '#193D8C',
    800: '#153273',
    900: '#14284B',
    950: '#0D1B33',
  },
  secondary: {
    50: '#F5F7FB',
    100: '#EEF2F8',
    200: '#E3E9F2',
    300: '#CBD5E1',
    400: '#94A3B8',
    500: '#64748B',
    600: '#475569',
    700: '#334155',
    800: '#172B4D',
    900: '#14284B',
    950: '#0B1629',
  },
  success: {
    50: 'hsl(138, 76%, 97%)',
    500: 'hsl(142, 72%, 29%)',
    700: 'hsl(143, 64%, 20%)',
  },
  warning: {
    50: 'hsl(48, 100%, 96%)',
    500: 'hsl(38, 92%, 50%)',
    700: 'hsl(35, 92%, 32%)',
  },
  error: {
    50: 'hsl(5, 86%, 97%)',
    500: 'hsl(4, 77%, 40%)',
    700: 'hsl(4, 74%, 28%)',
  },
  info: {
    50: 'hsl(204, 100%, 97%)',
    500: 'hsl(201, 96%, 36%)',
    700: 'hsl(202, 80%, 24%)',
  },
};

export function readCssHsl(varName: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return fallback;
  }
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(varName)
    .trim();
  if (!raw) return fallback;
  const parts = raw.split(/\s+/);
  if (parts.length >= 3) {
    return `hsl(${parts[0]}, ${parts[1]}, ${parts[2]})`;
  }
  return fallback;
}

export const getAntdTheme = (isDark = false): ThemeConfig => ({
  algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
  token: {
    colorPrimary: readCssHsl('--primary', '#2457C5'),
    colorBgContainer: readCssHsl('--card', isDark ? 'hsl(218, 36%, 11%)' : '#FFFFFF'),
    colorBgElevated: readCssHsl('--popover', isDark ? 'hsl(218, 36%, 12%)' : '#FFFFFF'),
    colorText: readCssHsl('--foreground', isDark ? 'hsl(210, 40%, 96%)' : '#172B4D'),
    colorTextSecondary: readCssHsl('--muted-foreground', isDark ? 'hsl(220, 14%, 66%)' : '#64748B'),
    colorBorder: readCssHsl('--border', isDark ? 'hsl(218, 24%, 21%)' : '#E3E9F2'),
    colorSuccess: readCssHsl('--success', 'hsl(142, 72%, 29%)'),
    colorWarning: readCssHsl('--warning', 'hsl(38, 92%, 50%)'),
    colorError: readCssHsl('--destructive', 'hsl(4, 77%, 40%)'),
    colorInfo: readCssHsl('--info', 'hsl(201, 96%, 36%)'),
    borderRadius: 10,
    borderRadiusLG: 16,
    fontFamily: 'inherit',
    controlHeight: 44,
  },
});

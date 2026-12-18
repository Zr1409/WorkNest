import React, { useEffect, useState } from 'react';
import { ConfigProvider } from 'antd';
import { getAntdTheme } from './theme';
import { useTheme } from '@/components/theme-provider';

export function AntdBridge({
  children,
  isDark: isDarkProp,
}: {
  children: React.ReactNode;
  isDark?: boolean;
}) {
  const { theme } = useTheme();
  const [resolvedDark, setResolvedDark] = useState<boolean>(() => {
    if (typeof isDarkProp === 'boolean') return isDarkProp;
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return theme === 'dark';
  });

  useEffect(() => {
    if (typeof isDarkProp === 'boolean') {
      setResolvedDark(isDarkProp);
      return;
    }
    if (theme === 'dark') {
      setResolvedDark(true);
    } else if (theme === 'light') {
      setResolvedDark(false);
    } else if (typeof window !== 'undefined') {
      setResolvedDark(window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
  }, [theme, isDarkProp]);

  const antdThemeConfig = React.useMemo(
    () => getAntdTheme(resolvedDark),
    [resolvedDark]
  );

  return <ConfigProvider theme={antdThemeConfig}>{children}</ConfigProvider>;
}

export const AntdConfig = AntdBridge;

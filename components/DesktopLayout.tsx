import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { Sidebar } from '@/components/Sidebar';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useColors } from '@/hooks/use-colors';

interface DesktopLayoutProps {
  children: React.ReactNode;
}

/**
 * Wraps content with a Sidebar on desktop (>= 768px web) or renders children directly on mobile.
 */
export function DesktopLayout({ children }: DesktopLayoutProps) {
  const { isDesktop } = useBreakpoint();
  const colors = useColors();

  // Only show sidebar on web desktop
  if (Platform.OS !== 'web' || !isDesktop) {
    return <>{children}</>;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Sidebar />
      <View style={styles.content}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
  },
  content: {
    flex: 1,
    overflow: 'hidden',
  },
});

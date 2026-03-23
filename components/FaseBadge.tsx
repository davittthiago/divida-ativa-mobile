import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FaseDevedor, FASES_CONFIG } from '@/types/divida';
import { useColorScheme } from '@/hooks/use-color-scheme';

interface FaseBadgeProps {
  fase: FaseDevedor;
  size?: 'sm' | 'md' | 'lg';
}

export function FaseBadge({ fase, size = 'md' }: FaseBadgeProps) {
  const scheme = useColorScheme() ?? 'light';
  const config = FASES_CONFIG[fase];
  const color = scheme === 'dark' ? config.darkColor : config.color;

  const paddingV = size === 'sm' ? 2 : size === 'lg' ? 8 : 4;
  const paddingH = size === 'sm' ? 6 : size === 'lg' ? 14 : 10;
  const fontSize = size === 'sm' ? 10 : size === 'lg' ? 14 : 12;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: color + '22',
          borderColor: color + '66',
          paddingVertical: paddingV,
          paddingHorizontal: paddingH,
        },
      ]}
    >
      <Text style={[styles.text, { color, fontSize }]}>
        {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 20,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});

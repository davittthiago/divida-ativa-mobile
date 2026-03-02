import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useColors } from '@/hooks/use-colors';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useDevedores } from '@/context/DevedoresContext';
import { formatarValor } from '@/types/divida';

const NAV_ITEMS = [
  { href: '/(tabs)/index', label: 'Dashboard', icon: 'house.fill' as const },
  { href: '/(tabs)/devedores', label: 'Devedores', icon: 'person.2.fill' as const },
  { href: '/(tabs)/relatorios', label: 'Relatórios', icon: 'chart.bar.fill' as const },
];

export function Sidebar() {
  const colors = useColors();
  const router = useRouter();
  const pathname = usePathname();
  const { devedores } = useDevedores();

  const valorTotal = devedores.reduce((acc, d) => acc + d.valor, 0);

  const isActive = (href: string) => {
    if (href === '/(tabs)/index') return pathname === '/' || pathname === '/index';
    return pathname.includes(href.replace('/(tabs)/', ''));
  };

  return (
    <View style={[styles.sidebar, { backgroundColor: colors.surface, borderRightColor: colors.border }]}>
      {/* Logo / Branding */}
      <View style={[styles.brand, { borderBottomColor: colors.border }]}>
        <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
          <IconSymbol name="building.columns.fill" size={22} color="#fff" />
        </View>
        <View style={styles.brandText}>
          <Text style={[styles.brandTitle, { color: colors.foreground }]}>Dívida Ativa</Text>
          <Text style={[styles.brandSub, { color: colors.muted }]}>Gestão Municipal</Text>
        </View>
      </View>

      {/* Resumo rápido */}
      <View style={[styles.resumo, { backgroundColor: colors.primary + '15', borderRadius: 10, margin: 12 }]}>
        <Text style={[styles.resumoLabel, { color: colors.muted }]}>Total em Dívida</Text>
        <Text style={[styles.resumoValor, { color: colors.primary }]}>{formatarValor(valorTotal)}</Text>
        <Text style={[styles.resumoCount, { color: colors.muted }]}>{devedores.length} contribuintes</Text>
      </View>

      {/* Navegação */}
      <View style={styles.nav}>
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <TouchableOpacity
              key={item.href}
              style={[
                styles.navItem,
                active && { backgroundColor: colors.primary + '18' },
              ]}
              onPress={() => router.push(item.href as never)}
            >
              <IconSymbol
                name={item.icon}
                size={20}
                color={active ? colors.primary : colors.muted}
              />
              <Text
                style={[
                  styles.navLabel,
                  { color: active ? colors.primary : colors.foreground },
                  active && styles.navLabelActive,
                ]}
              >
                {item.label}
              </Text>
              {active && (
                <View style={[styles.activeBar, { backgroundColor: colors.primary }]} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Botão Novo Devedor */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.newBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.push('/cadastro' as never)}
        >
          <IconSymbol name="plus" size={18} color="#fff" />
          <Text style={styles.newBtnLabel}>Novo Devedor</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 240,
    height: '100%',
    borderRightWidth: 1,
    flexDirection: 'column',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  logoBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandText: { flex: 1 },
  brandTitle: { fontSize: 16, fontWeight: '700' },
  brandSub: { fontSize: 11, marginTop: 1 },
  resumo: { padding: 12 },
  resumoLabel: { fontSize: 11, fontWeight: '500', marginBottom: 2 },
  resumoValor: { fontSize: 18, fontWeight: '700', letterSpacing: -0.5 },
  resumoCount: { fontSize: 11, marginTop: 2 },
  nav: { flex: 1, paddingTop: 8, paddingHorizontal: 8 },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 8,
    marginBottom: 2,
    gap: 10,
    position: 'relative',
  },
  navLabel: { fontSize: 14, fontWeight: '500' },
  navLabelActive: { fontWeight: '600' },
  activeBar: {
    position: 'absolute',
    right: 0,
    top: '20%',
    bottom: '20%',
    width: 3,
    borderRadius: 2,
  },
  footer: { padding: 12, paddingBottom: 20 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 10,
    gap: 8,
  },
  newBtnLabel: { color: '#fff', fontSize: 14, fontWeight: '600' },
});

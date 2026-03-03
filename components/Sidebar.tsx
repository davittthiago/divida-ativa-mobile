import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, Alert } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useColors } from '@/hooks/use-colors';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useDevedores } from '@/context/DevedoresContext';
import { formatarValor } from '@/types/divida';

const NAV_ITEMS = [
  { href: '/(tabs)/index', label: 'Dashboard', icon: 'house.fill' as const },
  { href: '/(tabs)/devedores', label: 'Devedores', icon: 'person.2.fill' as const },
  { href: '/(tabs)/relatorios', label: 'Relatórios', icon: 'chart.bar.fill' as const },
  { href: '/auditoria', label: 'Auditoria', icon: 'list.bullet' as const },
];

const ADMIN_NAV_ITEMS: { href: string; label: string; icon: 'list.bullet' }[] = [];

export function Sidebar() {
  const colors = useColors();
  const router = useRouter();
  const pathname = usePathname();
  const { devedores, currentUser, logout, syncing, lastSync, sincronizar } = useDevedores();

  const valorTotal = devedores.reduce((acc, d) => acc + d.valor, 0);

  const isActive = (href: string) => {
    if (href === '/(tabs)/index') return pathname === '/' || pathname === '/index';
    return pathname.includes(href.replace('/(tabs)/', ''));
  };

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      if (!window.confirm('Deseja sair do sistema?')) return;
      logout().then(() => { window.location.href = '/login'; });
      return;
    }
    Alert.alert('Sair', 'Deseja sair do sistema?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: () => logout().then(() => router.replace('/login' as never)),
      },
    ]);
  };

  const displayName = currentUser?.displayName || currentUser?.username || 'Usuário';
  const roleLabel = currentUser?.role === 'admin' ? 'Administrador' : currentUser?.role === 'editor' ? 'Editor' : 'Visualizador';

  const formatLastSync = () => {
    if (!lastSync) return 'Nunca';
    const now = new Date();
    const diff = Math.floor((now.getTime() - lastSync.getTime()) / 1000);
    if (diff < 60) return 'Agora mesmo';
    if (diff < 3600) return `${Math.floor(diff / 60)}min atrás`;
    return lastSync.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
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
        <View style={styles.resumoRow}>
          <Text style={[styles.resumoCount, { color: colors.muted }]}>{devedores.length} contribuintes</Text>
          <TouchableOpacity onPress={sincronizar} disabled={syncing} style={styles.syncBtn}>
            <IconSymbol name="arrow.clockwise" size={13} color={syncing ? colors.primary : colors.muted} />
            <Text style={[styles.syncText, { color: syncing ? colors.primary : colors.muted }]}>
              {syncing ? 'Sincronizando...' : formatLastSync()}
            </Text>
          </TouchableOpacity>
        </View>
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

      {/* Seção Admin */}
      {currentUser?.role === 'admin' && (
        <View style={[styles.adminSection, { borderTopColor: colors.border }]}>
          <Text style={[styles.adminLabel, { color: colors.muted }]}>ADMINISTRAÇÃO</Text>
          {ADMIN_NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <TouchableOpacity
                key={item.href}
                style={[styles.navItem, active && { backgroundColor: colors.primary + '18' }]}
                onPress={() => router.push(item.href as never)}
              >
                <IconSymbol name={item.icon} size={20} color={active ? colors.primary : colors.muted} />
                <Text style={[styles.navLabel, { color: active ? colors.primary : colors.foreground }, active && styles.navLabelActive]}>
                  {item.label}
                </Text>
                {active && <View style={[styles.activeBar, { backgroundColor: colors.primary }]} />}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Botão Novo Devedor */}
      <TouchableOpacity
        style={[styles.newBtn, { backgroundColor: colors.primary, margin: 12 }]}
        onPress={() => router.push('/cadastro' as never)}
      >
        <IconSymbol name="plus" size={18} color="#fff" />
        <Text style={styles.newBtnLabel}>Novo Devedor</Text>
      </TouchableOpacity>

      {/* Usuário logado + logout */}
      <View style={[styles.userArea, { borderTopColor: colors.border }]}>
        <View style={styles.userInfo}>
          <View style={[styles.userAvatar, { backgroundColor: colors.primary + '22' }]}>
            <IconSymbol name="person.fill" size={16} color={colors.primary} />
          </View>
          <View style={styles.userText}>
            <Text style={[styles.userName, { color: colors.foreground }]} numberOfLines={1}>{displayName}</Text>
            <Text style={[styles.userRole, { color: colors.muted }]}>{roleLabel}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleLogout} style={[styles.logoutBtn, { backgroundColor: colors.error + '18' }]}>
          <IconSymbol name="arrow.right" size={16} color={colors.error} />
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
  resumoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  resumoCount: { fontSize: 11 },
  syncBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  syncText: { fontSize: 10 },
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
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 10,
    gap: 8,
  },
  newBtnLabel: { color: '#fff', fontSize: 14, fontWeight: '600' },
  userArea: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    gap: 8,
  },
  userInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  userAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userText: { flex: 1 },
  userName: { fontSize: 13, fontWeight: '600' },
  userRole: { fontSize: 11, marginTop: 1 },
  logoutBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  adminSection: {
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 4,
    borderTopWidth: 1,
  },
  adminLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
});

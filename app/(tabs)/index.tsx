import React, { useMemo } from 'react';
import {
  ScrollView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/screen-container';
import { useDevedores } from '@/context/DevedoresContext';
import { FaseBadge } from '@/components/FaseBadge';
import { FaseDevedor, FASES_CONFIG, formatarValor } from '@/types/divida';
import { useColors } from '@/hooks/use-colors';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useBreakpoint } from '@/hooks/use-breakpoint';

const FASES_ORDEM: FaseDevedor[] = ['pendente', 'notificado', 'parcelamento', 'pago', 'juridico', 'protestado'];

export default function DashboardScreen() {
  const { devedores, loading, resumoPorFase, valorTotalPorFase, setFiltroFase, currentUser, logout } = useDevedores();
  const colors = useColors();
  const router = useRouter();
  const { isDesktop } = useBreakpoint();
  const isDesktopWeb = Platform.OS === 'web' && isDesktop;

  const handleLogout = () => {
    if (Platform.OS === 'web') return; // No web, logout é feito pela sidebar
    logout().then(() => router.replace('/login' as never));
  };

  const resumo = resumoPorFase();
  const totais = valorTotalPorFase();

  const valorTotal = useMemo(
    () => devedores.reduce((acc, d) => acc + d.valor, 0),
    [devedores]
  );

  const recentes = useMemo(
    () => [...devedores]
      .sort((a, b) => new Date(b.atualizadoEm).getTime() - new Date(a.atualizadoEm).getTime())
      .slice(0, isDesktopWeb ? 10 : 5),
    [devedores, isDesktopWeb]
  );

  if (loading) {
    return (
      <ScreenContainer>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.muted }]}>
            Carregando dados...
          </Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, isDesktopWeb && styles.contentDesktop]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.header, isDesktopWeb && styles.headerDesktop]}>
          <View>
            <Text style={[styles.title, { color: colors.foreground }, isDesktopWeb && styles.titleDesktop]}>
              Dashboard
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {devedores.length} devedores cadastrados
            </Text>
          </View>
          {!isDesktopWeb && (
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
                onPress={() => router.push('/cadastro' as never)}
              >
                <IconSymbol name="plus" size={22} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.logoutBtn, { backgroundColor: colors.error + '18' }]}
                onPress={handleLogout}
              >
                <IconSymbol name="arrow.right" size={20} color={colors.error} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Desktop: Cards de resumo em linha + tabela abaixo */}
        {isDesktopWeb ? (
          <>
            {/* Cards de resumo em linha */}
            <View style={styles.desktopSummaryRow}>
              {/* Card Valor Total */}
              <View style={[styles.totalCardDesktop, { backgroundColor: colors.primary }]}>
                <Text style={styles.totalLabel}>Valor Total em Dívida</Text>
                <Text style={styles.totalValueDesktop}>{formatarValor(valorTotal)}</Text>
                <Text style={styles.totalSub}>{devedores.length} contribuintes</Text>
              </View>

              {/* Cards por Fase */}
              {FASES_ORDEM.map((fase) => {
                const config = FASES_CONFIG[fase];
                const count = resumo[fase];
                const valor = totais[fase];
                return (
                  <TouchableOpacity
                    key={fase}
                    style={[styles.faseCardDesktop, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    onPress={() => {
                      setFiltroFase(fase);
                      router.push('/(tabs)/devedores' as never);
                    }}
                  >
                    <View style={styles.faseCardDesktopTop}>
                      <View style={[styles.faseIconBg, { backgroundColor: config.color + '22' }]}>
                        <View style={[styles.faseIconDot, { backgroundColor: config.color }]} />
                      </View>
                      <Text style={[styles.faseCount, { color: colors.foreground }]}>{count}</Text>
                    </View>
                    <Text style={[styles.faseLabel, { color: colors.muted }]} numberOfLines={1}>
                      {config.label}
                    </Text>
                    <Text style={[styles.faseValor, { color: config.color }]} numberOfLines={1}>
                      {formatarValor(valor)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Tabela de Devedores Recentes */}
            <View style={[styles.tableCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableTitle, { color: colors.foreground }]}>
                  Atualizados Recentemente
                </Text>
                <TouchableOpacity
                  onPress={() => router.push('/(tabs)/devedores' as never)}
                  style={[styles.verTodosBtn, { borderColor: colors.border }]}
                >
                  <Text style={[styles.verTodosText, { color: colors.primary }]}>Ver todos</Text>
                  <IconSymbol name="arrow.right" size={14} color={colors.primary} />
                </TouchableOpacity>
              </View>

              {/* Cabeçalho da tabela */}
              <View style={[styles.tableRow, styles.tableHeadRow, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
                <Text style={[styles.tableHeadCell, { color: colors.muted, flex: 3 }]}>Nome</Text>
                <Text style={[styles.tableHeadCell, { color: colors.muted, flex: 2 }]}>CPF/CNPJ</Text>
                <Text style={[styles.tableHeadCell, { color: colors.muted, flex: 1 }]}>Ano</Text>
                <Text style={[styles.tableHeadCell, { color: colors.muted, flex: 2, textAlign: 'right' }]}>Valor</Text>
                <Text style={[styles.tableHeadCell, { color: colors.muted, flex: 2, textAlign: 'center' }]}>Fase</Text>
              </View>

              {/* Linhas da tabela */}
              {recentes.map((d, idx) => (
                <TouchableOpacity
                  key={d.id}
                  style={[
                    styles.tableRow,
                    idx % 2 === 0 && { backgroundColor: colors.background + '60' },
                    idx < recentes.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                  ]}
                  onPress={() => router.push({ pathname: '/devedor/[id]' as never, params: { id: d.id } })}
                >
                  <Text style={[styles.tableCell, { color: colors.foreground, flex: 3 }]} numberOfLines={1}>
                    {d.nome}
                  </Text>
                  <Text style={[styles.tableCell, { color: colors.muted, flex: 2 }]} numberOfLines={1}>
                    {d.cpfCnpj || '—'}
                  </Text>
                  <Text style={[styles.tableCell, { color: colors.muted, flex: 1 }]}>
                    {d.anoDivida || '—'}
                  </Text>
                  <Text style={[styles.tableCell, { color: colors.primary, flex: 2, textAlign: 'right', fontWeight: '600' }]}>
                    {formatarValor(d.valor)}
                  </Text>
                  <View style={{ flex: 2, alignItems: 'center' }}>
                    <FaseBadge fase={d.fase} size="sm" />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : (
          <>
            {/* Mobile: Layout original */}
            <View style={[styles.totalCard, { backgroundColor: colors.primary }]}>
              <Text style={styles.totalLabel}>Valor Total em Dívida</Text>
              <Text style={styles.totalValue}>{formatarValor(valorTotal)}</Text>
              <Text style={styles.totalSub}>{devedores.length} contribuintes</Text>
            </View>

            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Por Fase</Text>
            <View style={styles.fasesGrid}>
              {FASES_ORDEM.map((fase) => {
                const config = FASES_CONFIG[fase];
                const count = resumo[fase];
                const valor = totais[fase];
                return (
                  <TouchableOpacity
                    key={fase}
                    style={[styles.faseCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    onPress={() => {
                      setFiltroFase(fase);
                      router.push('/(tabs)/devedores' as never);
                    }}
                  >
                    <View style={[styles.faseIconBg, { backgroundColor: config.color + '22' }]}>
                      <View style={[styles.faseIconDot, { backgroundColor: config.color }]} />
                    </View>
                    <Text style={[styles.faseLabel, { color: colors.muted }]} numberOfLines={1}>
                      {config.label}
                    </Text>
                    <Text style={[styles.faseCount, { color: colors.foreground }]}>{count}</Text>
                    <Text style={[styles.faseValor, { color: config.color }]} numberOfLines={1}>
                      {formatarValor(valor)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Atualizados Recentemente
            </Text>
            <View style={[styles.recentCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {recentes.map((d, idx) => (
                <TouchableOpacity
                  key={d.id}
                  style={[
                    styles.recentItem,
                    idx < recentes.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                  ]}
                  onPress={() => router.push({ pathname: '/devedor/[id]' as never, params: { id: d.id } })}
                >
                  <View style={styles.recentInfo}>
                    <Text style={[styles.recentNome, { color: colors.foreground }]} numberOfLines={1}>
                      {d.nome}
                    </Text>
                    <Text style={[styles.recentValor, { color: colors.muted }]}>
                      {formatarValor(d.valor)}
                    </Text>
                  </View>
                  <FaseBadge fase={d.fase} size="sm" />
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        <View style={styles.bottomSpace} />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 16 },
  contentDesktop: { padding: 28, paddingTop: 20 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerDesktop: { marginBottom: 24 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  titleDesktop: { fontSize: 32 },
  subtitle: { fontSize: 14, marginTop: 2 },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Desktop summary row
  desktopSummaryRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
    flexWrap: 'wrap',
  },
  totalCardDesktop: {
    flex: 1,
    minWidth: 180,
    borderRadius: 14,
    padding: 18,
  },
  totalValueDesktop: { color: '#fff', fontSize: 26, fontWeight: '700', marginTop: 4, letterSpacing: -0.5 },
  faseCardDesktop: {
    flex: 1,
    minWidth: 120,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    gap: 4,
  },
  faseCardDesktopTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  // Table
  tableCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 8,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    paddingBottom: 12,
  },
  tableTitle: { fontSize: 16, fontWeight: '600' },
  verTodosBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  verTodosText: { fontSize: 13, fontWeight: '500' },
  tableHeadRow: {
    paddingVertical: 10,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  tableHeadCell: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  tableCell: { fontSize: 14 },
  // Mobile styles
  totalCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  totalLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '500' },
  totalValue: { color: '#fff', fontSize: 32, fontWeight: '700', marginTop: 4, letterSpacing: -1 },
  totalSub: { color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '600', marginBottom: 12 },
  fasesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  faseCard: {
    width: '47%',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    gap: 4,
  },
  faseIconBg: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  faseIconDot: { width: 12, height: 12, borderRadius: 6 },
  faseLabel: { fontSize: 12, fontWeight: '500' },
  faseCount: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5 },
  faseValor: { fontSize: 11, fontWeight: '600' },
  recentCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 8,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    gap: 8,
  },
  recentInfo: { flex: 1 },
  recentNome: { fontSize: 14, fontWeight: '500' },
  recentValor: { fontSize: 12, marginTop: 2 },
  bottomSpace: { height: 20 },
});

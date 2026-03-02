import React, { useMemo } from 'react';
import {
  ScrollView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/screen-container';
import { useDevedores } from '@/context/DevedoresContext';
import { FaseBadge } from '@/components/FaseBadge';
import { FaseDevedor, FASES_CONFIG, formatarValor } from '@/types/divida';
import { useColors } from '@/hooks/use-colors';
import { IconSymbol } from '@/components/ui/icon-symbol';

const FASES_ORDEM: FaseDevedor[] = ['pendente', 'notificado', 'parcelamento', 'pago', 'juridico', 'protestado'];

export default function DashboardScreen() {
  const { devedores, loading, resumoPorFase, valorTotalPorFase, setFiltroFase } = useDevedores();
  const colors = useColors();
  const router = useRouter();

  const resumo = resumoPorFase();
  const totais = valorTotalPorFase();

  const valorTotal = useMemo(
    () => devedores.reduce((acc, d) => acc + d.valor, 0),
    [devedores]
  );

  const recentes = useMemo(
    () => [...devedores]
      .sort((a, b) => new Date(b.atualizadoEm).getTime() - new Date(a.atualizadoEm).getTime())
      .slice(0, 5),
    [devedores]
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
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: colors.foreground }]}>
              Dívida Ativa
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {devedores.length} devedores cadastrados
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
            onPress={() => router.push('/cadastro' as never)}
          >
            <IconSymbol name="plus" size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Card Valor Total */}
        <View style={[styles.totalCard, { backgroundColor: colors.primary }]}>
          <Text style={styles.totalLabel}>Valor Total em Dívida</Text>
          <Text style={styles.totalValue}>{formatarValor(valorTotal)}</Text>
          <Text style={styles.totalSub}>{devedores.length} contribuintes</Text>
        </View>

        {/* Cards por Fase */}
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Por Fase
        </Text>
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
                <Text style={[styles.faseCount, { color: colors.foreground }]}>
                  {count}
                </Text>
                <Text style={[styles.faseValor, { color: config.color }]} numberOfLines={1}>
                  {formatarValor(valor)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Recentes */}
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

        <View style={styles.bottomSpace} />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 16 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, marginTop: 2 },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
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

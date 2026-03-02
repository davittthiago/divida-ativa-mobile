import React, { useMemo } from 'react';
import {
  ScrollView,
  Text,
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/screen-container';
import { useDevedores } from '@/context/DevedoresContext';
import { FaseDevedor, FASES_CONFIG, formatarValor } from '@/types/divida';
import { useColors } from '@/hooks/use-colors';

const FASES_ORDEM: FaseDevedor[] = ['pendente', 'notificado', 'parcelamento', 'pago', 'juridico', 'protestado'];

export default function RelatoriosScreen() {
  const { devedores, resumoPorFase, valorTotalPorFase, setFiltroFase } = useDevedores();
  const colors = useColors();
  const router = useRouter();

  const resumo = resumoPorFase();
  const totais = valorTotalPorFase();
  const totalGeral = useMemo(() => devedores.reduce((acc, d) => acc + d.valor, 0), [devedores]);
  const totalDevedores = devedores.length;

  const maxCount = Math.max(...FASES_ORDEM.map(f => resumo[f]), 1);

  return (
    <ScreenContainer>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Text style={[styles.title, { color: colors.foreground }]}>Relatórios</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          Visão geral da dívida ativa
        </Text>

        {/* Resumo Geral */}
        <View style={[styles.resumoCard, { backgroundColor: colors.primary }]}>
          <View style={styles.resumoRow}>
            <View style={styles.resumoItem}>
              <Text style={styles.resumoLabel}>Total de Devedores</Text>
              <Text style={styles.resumoValue}>{totalDevedores}</Text>
            </View>
            <View style={[styles.resumoDivider]} />
            <View style={styles.resumoItem}>
              <Text style={styles.resumoLabel}>Valor Total</Text>
              <Text style={styles.resumoValueSm}>{formatarValor(totalGeral)}</Text>
            </View>
          </View>
        </View>

        {/* Gráfico de Barras por Fase */}
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Distribuição por Fase
        </Text>
        <View style={[styles.graficoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {FASES_ORDEM.map((fase) => {
            const config = FASES_CONFIG[fase];
            const count = resumo[fase];
            const pct = maxCount > 0 ? (count / maxCount) : 0;
            return (
              <TouchableOpacity
                key={fase}
                style={styles.barRow}
                onPress={() => {
                  setFiltroFase(fase);
                  router.push('/(tabs)/devedores' as never);
                }}
              >
                <Text style={[styles.barLabel, { color: colors.muted }]} numberOfLines={1}>
                  {config.label}
                </Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { backgroundColor: config.color, width: `${Math.max(pct * 100, 2)}%` },
                    ]}
                  />
                </View>
                <Text style={[styles.barCount, { color: config.color }]}>{count}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Tabela por Fase */}
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Valores por Fase
        </Text>
        <View style={[styles.tabelaCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.tabelaHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.tabelaHeaderText, { color: colors.muted, flex: 2 }]}>Fase</Text>
            <Text style={[styles.tabelaHeaderText, { color: colors.muted }]}>Qtd</Text>
            <Text style={[styles.tabelaHeaderText, { color: colors.muted, flex: 2, textAlign: 'right' }]}>Valor</Text>
          </View>
          {FASES_ORDEM.map((fase, idx) => {
            const config = FASES_CONFIG[fase];
            const count = resumo[fase];
            const valor = totais[fase];
            return (
              <TouchableOpacity
                key={fase}
                style={[
                  styles.tabelaRow,
                  idx < FASES_ORDEM.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                ]}
                onPress={() => {
                  setFiltroFase(fase);
                  router.push('/(tabs)/devedores' as never);
                }}
              >
                <View style={styles.tabelaFaseCell}>
                  <View style={[styles.tabelaDot, { backgroundColor: config.color }]} />
                  <Text style={[styles.tabelaFaseLabel, { color: colors.foreground }]} numberOfLines={1}>
                    {config.label}
                  </Text>
                </View>
                <Text style={[styles.tabelaCount, { color: colors.foreground }]}>{count}</Text>
                <Text style={[styles.tabelaValor, { color: config.color }]} numberOfLines={1}>
                  {formatarValor(valor)}
                </Text>
              </TouchableOpacity>
            );
          })}
          <View style={[styles.tabelaTotal, { borderTopColor: colors.border }]}>
            <Text style={[styles.tabelaTotalLabel, { color: colors.foreground }]}>Total</Text>
            <Text style={[styles.tabelaTotalCount, { color: colors.foreground }]}>{totalDevedores}</Text>
            <Text style={[styles.tabelaTotalValor, { color: colors.primary }]}>
              {formatarValor(totalGeral)}
            </Text>
          </View>
        </View>

        {/* Percentuais */}
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Percentual por Fase
        </Text>
        <View style={[styles.pctCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {FASES_ORDEM.map((fase) => {
            const config = FASES_CONFIG[fase];
            const count = resumo[fase];
            const pct = totalDevedores > 0 ? ((count / totalDevedores) * 100).toFixed(1) : '0.0';
            const pctNum = totalDevedores > 0 ? (count / totalDevedores) : 0;
            return (
              <View key={fase} style={styles.pctRow}>
                <View style={styles.pctInfo}>
                  <View style={[styles.pctDot, { backgroundColor: config.color }]} />
                  <Text style={[styles.pctLabel, { color: colors.foreground }]}>{config.label}</Text>
                  <Text style={[styles.pctValue, { color: config.color }]}>{pct}%</Text>
                </View>
                <View style={[styles.pctTrack, { backgroundColor: colors.border }]}>
                  <View
                    style={[
                      styles.pctFill,
                      { backgroundColor: config.color, width: `${Math.max(pctNum * 100, 0.5)}%` },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 16 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, marginTop: 2, marginBottom: 20 },
  sectionTitle: { fontSize: 17, fontWeight: '600', marginBottom: 12, marginTop: 8 },
  resumoCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  resumoRow: { flexDirection: 'row', alignItems: 'center' },
  resumoItem: { flex: 1, alignItems: 'center' },
  resumoLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '500' },
  resumoValue: { color: '#fff', fontSize: 36, fontWeight: '700', marginTop: 4 },
  resumoValueSm: { color: '#fff', fontSize: 20, fontWeight: '700', marginTop: 4 },
  resumoDivider: { width: 1, height: 50, backgroundColor: 'rgba(255,255,255,0.3)' },
  graficoCard: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    gap: 12,
    marginBottom: 8,
  },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 90, fontSize: 12 },
  barTrack: {
    flex: 1,
    height: 8,
    backgroundColor: 'rgba(0,0,0,0.08)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 4 },
  barCount: { width: 28, fontSize: 13, fontWeight: '600', textAlign: 'right' },
  tabelaCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 8,
  },
  tabelaHeader: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  tabelaHeaderText: { fontSize: 12, fontWeight: '600', flex: 1 },
  tabelaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  tabelaFaseCell: { flex: 2, flexDirection: 'row', alignItems: 'center', gap: 8 },
  tabelaDot: { width: 8, height: 8, borderRadius: 4 },
  tabelaFaseLabel: { fontSize: 14, flex: 1 },
  tabelaCount: { flex: 1, fontSize: 14, fontWeight: '500' },
  tabelaValor: { flex: 2, fontSize: 13, fontWeight: '600', textAlign: 'right' },
  tabelaTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 2,
  },
  tabelaTotalLabel: { flex: 2, fontSize: 14, fontWeight: '700' },
  tabelaTotalCount: { flex: 1, fontSize: 14, fontWeight: '700' },
  tabelaTotalValor: { flex: 2, fontSize: 14, fontWeight: '700', textAlign: 'right' },
  pctCard: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    gap: 10,
    marginBottom: 8,
  },
  pctRow: { gap: 4 },
  pctInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  pctDot: { width: 8, height: 8, borderRadius: 4 },
  pctLabel: { flex: 1, fontSize: 13 },
  pctValue: { fontSize: 13, fontWeight: '600' },
  pctTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  pctFill: { height: '100%', borderRadius: 3 },
  bottomSpace: { height: 20 },
});

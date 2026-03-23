import React, { useMemo } from 'react';
import {
  ScrollView,
  Text,
  View,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/screen-container';
import { useDevedores } from '@/context/DevedoresContext';
import { FaseDevedor, FASES_CONFIG, formatarValor } from '@/types/divida';
import { useColors } from '@/hooks/use-colors';
import { useBreakpoint } from '@/hooks/use-breakpoint';

const FASES_ORDEM: FaseDevedor[] = ['pendente', 'notificado', 'parcelamento', 'pago', 'juridico', 'protestado'];

export default function RelatoriosScreen() {
  const { devedores, resumoPorFase, valorTotalPorFase, setFiltroFase } = useDevedores();
  const colors = useColors();
  const router = useRouter();
  const { isDesktop } = useBreakpoint();
  const isDesktopWeb = Platform.OS === 'web' && isDesktop;

  const resumo = resumoPorFase();
  const totais = valorTotalPorFase();
  const totalGeral = useMemo(() => devedores.reduce((acc, d) => acc + d.valor, 0), [devedores]);
  const totalDevedores = devedores.length;
  const maxCount = Math.max(...FASES_ORDEM.map(f => resumo[f]), 1);

  // Gráfico de barras
  const GraficoBarras = () => (
    <View style={[styles.graficoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.cardTitle, { color: colors.foreground }]}>Distribuição por Fase</Text>
      <View style={styles.graficoContent}>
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
              <Text style={[styles.barLabel, { color: colors.muted, width: isDesktopWeb ? 110 : 90 }]} numberOfLines={1}>
                {config.label}
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { backgroundColor: config.color, width: `${Math.max(pct * 100, 2)}%` }]} />
              </View>
              <Text style={[styles.barCount, { color: config.color }]}>{count}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  // Tabela por fase
  const TabelaFases = () => (
    <View style={[styles.tabelaCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.cardTitle, { color: colors.foreground }]}>Valores por Fase</Text>
      <View style={[styles.tabelaHeader, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <Text style={[styles.tabelaHeaderText, { color: colors.muted, flex: 2 }]}>Fase</Text>
        <Text style={[styles.tabelaHeaderText, { color: colors.muted }]}>Qtd</Text>
        <Text style={[styles.tabelaHeaderText, { color: colors.muted, flex: 2, textAlign: 'right' }]}>Valor</Text>
        <Text style={[styles.tabelaHeaderText, { color: colors.muted, textAlign: 'right' }]}>%</Text>
      </View>
      {FASES_ORDEM.map((fase, idx) => {
        const config = FASES_CONFIG[fase];
        const count = resumo[fase];
        const valor = totais[fase];
        const pct = totalDevedores > 0 ? ((count / totalDevedores) * 100).toFixed(1) : '0.0';
        return (
          <TouchableOpacity
            key={fase}
            style={[
              styles.tabelaRow,
              idx % 2 === 0 && { backgroundColor: colors.background + '50' },
              idx < FASES_ORDEM.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
            ]}
            onPress={() => {
              setFiltroFase(fase);
              router.push('/(tabs)/devedores' as never);
            }}
          >
            <View style={[styles.tabelaFaseCell, { flex: 2 }]}>
              <View style={[styles.tabelaDot, { backgroundColor: config.color }]} />
              <Text style={[styles.tabelaFaseLabel, { color: colors.foreground }]} numberOfLines={1}>
                {config.label}
              </Text>
            </View>
            <Text style={[styles.tabelaCount, { color: colors.foreground }]}>{count}</Text>
            <Text style={[styles.tabelaValor, { color: config.color }]} numberOfLines={1}>
              {formatarValor(valor)}
            </Text>
            <Text style={[styles.tabelaPct, { color: colors.muted }]}>{pct}%</Text>
          </TouchableOpacity>
        );
      })}
      <View style={[styles.tabelaTotal, { borderTopColor: colors.border }]}>
        <Text style={[styles.tabelaTotalLabel, { color: colors.foreground, flex: 2 }]}>Total</Text>
        <Text style={[styles.tabelaTotalCount, { color: colors.foreground }]}>{totalDevedores}</Text>
        <Text style={[styles.tabelaTotalValor, { color: colors.primary }]}>{formatarValor(totalGeral)}</Text>
        <Text style={[styles.tabelaPct, { color: colors.muted }]}>100%</Text>
      </View>
    </View>
  );

  // Gráfico de Arrecadação Mensal por Tipo
  const ArrecadacaoMensalPorTipo = () => {
    const tiposDivida = ['IPTU', 'Taxas', 'ISS', 'Outras'];
    const coresTipo = { IPTU: '#3B82F6', Taxas: '#10B981', ISS: '#F59E0B', Outras: '#8B5CF6' };
    const arrecadacaoMensal = useMemo(() => {
      const meses: Record<string, Record<string, number>> = {};
      devedores.forEach(d => {
        if(d.dataPagamentoNotificacao || d.dataPagamentoCartorio) {
          const dataPag = d.dataPagamentoNotificacao || d.dataPagamentoCartorio;
          if(!dataPag) return;
          const [ano, mes] = dataPag.split('-');
          const mesAno = `${mes}/${ano}`;
          if(!meses[mesAno]) meses[mesAno] = {};
          tiposDivida.forEach(t => {
            if(!meses[mesAno][t]) meses[mesAno][t] = 0;
          });
          const tipo = d.cadastroMunicipal?.includes('ISS') ? 'ISS' : d.cadastroMunicipal?.includes('Taxa') ? 'Taxas' : d.cadastroMunicipal?.includes('IPTU') ? 'IPTU' : 'Outras';
          meses[mesAno][tipo] += d.valorPago || d.valor;
        }
      });
      return meses;
    }, [devedores]);
    
    const mesesOrdenados = Object.keys(arrecadacaoMensal).sort();
    if(mesesOrdenados.length === 0) return null;
    
    return (
      <View style={[styles.arrecadacaoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.foreground }]}>Arrecadação Mensal por Tipo</Text>
        <View style={styles.arrecadacaoContent}>
          {mesesOrdenados.map(mes => {
            const total = tiposDivida.reduce((s, t) => s + (arrecadacaoMensal[mes][t] || 0), 0);
            return (
              <View key={mes} style={[styles.mesRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.mesLabel, { color: colors.muted }]}>{mes}</Text>
                <View style={styles.tiposRow}>
                  {tiposDivida.map(tipo => {
                    const valor = arrecadacaoMensal[mes][tipo] || 0;
                    const pct = total > 0 ? (valor / total) * 100 : 0;
                    return (
                      <View key={tipo} style={[styles.tipoBox, { backgroundColor: coresTipo[tipo as keyof typeof coresTipo] + '22', borderColor: coresTipo[tipo as keyof typeof coresTipo] }]}>
                        <Text style={[styles.tipoLabel, { color: coresTipo[tipo as keyof typeof coresTipo] }]}>{tipo}</Text>
                        <Text style={[styles.tipoValor, { color: coresTipo[tipo as keyof typeof coresTipo] }]}>{formatarValor(valor)}</Text>
                        <Text style={[styles.tipoPct, { color: coresTipo[tipo as keyof typeof coresTipo] }]}>{pct.toFixed(0)}%</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  // Percentuais
  const Percentuais = () => (
    <View style={[styles.pctCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.cardTitle, { color: colors.foreground }]}>Percentual por Fase</Text>
      <View style={styles.pctContent}>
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
                <View style={[styles.pctFill, { backgroundColor: config.color, width: `${Math.max(pctNum * 100, 0.5)}%` }]} />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );

  return (
    <ScreenContainer>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, isDesktopWeb && styles.contentDesktop]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.headerRow, isDesktopWeb && styles.headerRowDesktop]}>
          <View>
            <Text style={[styles.title, { color: colors.foreground }, isDesktopWeb && styles.titleDesktop]}>
              Relatórios
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              Visão geral da dívida ativa
            </Text>
          </View>
        </View>

        {/* Cards de Resumo */}
        <View style={[styles.resumoRow, isDesktopWeb && styles.resumoRowDesktop]}>
          <View style={[styles.resumoCard, { backgroundColor: colors.primary, flex: isDesktopWeb ? 1 : undefined }]}>
            <Text style={styles.resumoLabel}>Total de Devedores</Text>
            <Text style={styles.resumoValue}>{totalDevedores}</Text>
          </View>
          <View style={[styles.resumoCard, { backgroundColor: '#1E7B34', flex: isDesktopWeb ? 1 : undefined }]}>
            <Text style={styles.resumoLabel}>Pagos</Text>
            <Text style={styles.resumoValue}>{resumo.pago}</Text>
            <Text style={styles.resumoSubValue}>{formatarValor(totais.pago)}</Text>
          </View>
          <View style={[styles.resumoCard, { backgroundColor: '#B45309', flex: isDesktopWeb ? 1 : undefined }]}>
            <Text style={styles.resumoLabel}>Pendentes</Text>
            <Text style={styles.resumoValue}>{resumo.pendente}</Text>
            <Text style={styles.resumoSubValue}>{formatarValor(totais.pendente)}</Text>
          </View>
          <View style={[styles.resumoCard, { backgroundColor: '#1D4ED8', flex: isDesktopWeb ? 1 : undefined }]}>
            <Text style={styles.resumoLabel}>Valor Total</Text>
            <Text style={[styles.resumoValueSm]}>{formatarValor(totalGeral)}</Text>
          </View>
        </View>

        {/* Desktop: 2 colunas */}
        {isDesktopWeb ? (
          <>
            <View style={styles.desktopGrid}>
              <View style={styles.desktopCol}>
                <GraficoBarras />
              </View>
              <View style={styles.desktopCol}>
                <Percentuais />
              </View>
            </View>
            <TabelaFases />
            {ArrecadacaoMensalPorTipo() && <View style={styles.sectionSpacer} />}
            {ArrecadacaoMensalPorTipo()}
          </>
        ) : (
          <>
            <GraficoBarras />
            <View style={styles.sectionSpacer} />
            <TabelaFases />
            <View style={styles.sectionSpacer} />
            <Percentuais />
            {ArrecadacaoMensalPorTipo() && <View style={styles.sectionSpacer} />}
            {ArrecadacaoMensalPorTipo()}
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
  headerRow: { marginBottom: 20 },
  headerRowDesktop: { marginBottom: 24 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  titleDesktop: { fontSize: 32 },
  subtitle: { fontSize: 14, marginTop: 2 },
  // Resumo cards
  resumoRow: { gap: 10, marginBottom: 24 },
  resumoRowDesktop: { flexDirection: 'row' },
  resumoCard: { borderRadius: 14, padding: 16, marginBottom: 0 },
  resumoLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '500' },
  resumoValue: { color: '#fff', fontSize: 32, fontWeight: '700', marginTop: 4 },
  resumoValueSm: { color: '#fff', fontSize: 20, fontWeight: '700', marginTop: 4 },
  resumoSubValue: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },
  // Desktop grid
  desktopGrid: { flexDirection: 'row', gap: 16, marginBottom: 16 },
  desktopCol: { flex: 1 },
  // Card title
  cardTitle: { fontSize: 15, fontWeight: '600', marginBottom: 14 },
  // Gráfico
  graficoCard: { borderRadius: 14, padding: 18, borderWidth: 1, marginBottom: 0 },
  graficoContent: { gap: 12 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { fontSize: 12 },
  barTrack: { flex: 1, height: 8, backgroundColor: 'rgba(0,0,0,0.08)', borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  barCount: { width: 28, fontSize: 13, fontWeight: '600', textAlign: 'right' },
  // Tabela
  tabelaCard: { borderRadius: 14, borderWidth: 1, overflow: 'hidden', marginBottom: 0 },
  tabelaHeader: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  tabelaHeaderText: { fontSize: 12, fontWeight: '600', flex: 1, textTransform: 'uppercase', letterSpacing: 0.4 },
  tabelaRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  tabelaFaseCell: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tabelaDot: { width: 8, height: 8, borderRadius: 4 },
  tabelaFaseLabel: { fontSize: 14, flex: 1 },
  tabelaCount: { flex: 1, fontSize: 14, fontWeight: '500' },
  tabelaValor: { flex: 2, fontSize: 13, fontWeight: '600', textAlign: 'right' },
  tabelaPct: { flex: 1, fontSize: 12, textAlign: 'right' },
  tabelaTotal: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 2 },
  tabelaTotalLabel: { fontSize: 14, fontWeight: '700' },
  tabelaTotalCount: { flex: 1, fontSize: 14, fontWeight: '700' },
  tabelaTotalValor: { flex: 2, fontSize: 14, fontWeight: '700', textAlign: 'right' },
  // Percentuais
  pctCard: { borderRadius: 14, padding: 18, borderWidth: 1, marginBottom: 0 },
  pctContent: { gap: 10 },
  pctRow: { gap: 4 },
  pctInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  pctDot: { width: 8, height: 8, borderRadius: 4 },
  pctLabel: { flex: 1, fontSize: 13 },
  pctValue: { fontSize: 13, fontWeight: '600' },
  pctTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  pctFill: { height: '100%', borderRadius: 3 },
  arrecadacaoCard: { borderRadius: 14, padding: 18, borderWidth: 1, marginBottom: 0 },
  arrecadacaoContent: { gap: 12 },
  mesRow: { paddingVertical: 12, borderBottomWidth: 1 },
  mesLabel: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  tiposRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  tipoBox: { flex: 1, minWidth: 80, borderRadius: 8, padding: 10, borderWidth: 1, alignItems: 'center' },
  tipoLabel: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
  tipoValor: { fontSize: 12, fontWeight: '700', marginBottom: 2 },
  tipoPct: { fontSize: 10, fontWeight: '500' },
  sectionSpacer: { height: 16 },
  bottomSpace: { height: 20 },
});

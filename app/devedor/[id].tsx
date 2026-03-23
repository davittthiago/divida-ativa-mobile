import React, { useState, useMemo } from 'react';
import {
  ScrollView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/screen-container';
import { useDevedores } from '@/context/DevedoresContext';
import { FaseBadge } from '@/components/FaseBadge';
import { FaseDevedor, FASES_CONFIG, formatarValor, formatarCpfCnpj } from '@/types/divida';
import { useColors } from '@/hooks/use-colors';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useBreakpoint } from '@/hooks/use-breakpoint';

const FASES_ORDEM: FaseDevedor[] = ['pendente', 'notificado', 'parcelamento', 'pago', 'juridico', 'protestado'];

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  } catch {
    return dateStr;
  }
}

function InfoRow({ label, value, foreground, muted }: { label: string; value: string; foreground: string; muted: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: muted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: foreground }]}>{value || '—'}</Text>
    </View>
  );
}

export default function DevedorDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { devedores, mudarFase, excluirDevedor } = useDevedores();
  const colors = useColors();
  const router = useRouter();
  const { isDesktop } = useBreakpoint();
  const isDesktopWeb = Platform.OS === 'web' && isDesktop;

  const [modalVisible, setModalVisible] = useState(false);
  const [observacao, setObservacao] = useState('');
  const [faseSelecionada, setFaseSelecionada] = useState<FaseDevedor | null>(null);

  const devedor = useMemo(() => devedores.find(d => d.id === id), [devedores, id]);

  if (!devedor) {
    return (
      <ScreenContainer>
        <View style={styles.notFound}>
          <Text style={{ color: colors.muted }}>Devedor não encontrado.</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={{ color: colors.primary }}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </ScreenContainer>
    );
  }

  const confirmarMudancaFase = async () => {
    if (!faseSelecionada) return;
    await mudarFase(devedor.id, faseSelecionada, observacao || undefined);
    setModalVisible(false);
    setObservacao('');
    setFaseSelecionada(null);
  };

  const confirmarExclusao = () => {
    Alert.alert(
      'Excluir Devedor',
      `Deseja excluir "${devedor.nome}"? Esta ação não pode ser desfeita.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            await excluirDevedor(devedor.id);
            router.back();
          },
        },
      ]
    );
  };

  // Painel de mudança de fase (usado em modal no mobile, em coluna no desktop)
  const FasePanel = () => (
    <View style={[styles.fasePanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.fasePanelTitle, { color: colors.foreground }]}>Mudar Fase</Text>
      <Text style={[styles.fasePanelSub, { color: colors.muted }]}>
        Fase atual: <Text style={{ fontWeight: '600' }}>{FASES_CONFIG[devedor.fase].label}</Text>
      </Text>
      {FASES_ORDEM.map((fase) => {
        const config = FASES_CONFIG[fase];
        const isAtual = fase === devedor.fase;
        const isSelecionada = fase === faseSelecionada;
        return (
          <TouchableOpacity
            key={fase}
            style={[
              styles.faseOption,
              {
                backgroundColor: isSelecionada ? config.color + '22' : isAtual ? colors.border + '80' : 'transparent',
                borderColor: isSelecionada ? config.color : colors.border,
              },
            ]}
            onPress={() => setFaseSelecionada(fase)}
            disabled={isAtual}
          >
            <View style={[styles.faseOptionDot, { backgroundColor: config.color }]} />
            <Text style={[styles.faseOptionLabel, { color: isAtual ? colors.muted : colors.foreground }]}>
              {config.label}
            </Text>
            {isAtual && <Text style={[styles.faseAtualTag, { color: colors.muted }]}>(atual)</Text>}
            {isSelecionada && <IconSymbol name="checkmark.circle.fill" size={18} color={config.color} />}
          </TouchableOpacity>
        );
      })}
      {faseSelecionada && (
        <TextInput
          style={[styles.obsInput, { borderColor: colors.border, color: colors.foreground, backgroundColor: colors.background }]}
          placeholder="Observação (opcional)"
          placeholderTextColor={colors.muted}
          value={observacao}
          onChangeText={setObservacao}
          multiline
          numberOfLines={2}
        />
      )}
      <TouchableOpacity
        style={[styles.confirmarBtn, { backgroundColor: faseSelecionada ? colors.primary : colors.border }]}
        onPress={confirmarMudancaFase}
        disabled={!faseSelecionada}
      >
        <Text style={[styles.confirmarBtnText, { color: faseSelecionada ? '#fff' : colors.muted }]}>
          Confirmar Mudança
        </Text>
      </TouchableOpacity>
    </View>
  );

  // Coluna esquerda: dados do devedor
  const DadosDevedor = () => (
    <>
      {/* Nome e Fase */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.nome, { color: colors.foreground }]}>{devedor.nome}</Text>
        <FaseBadge fase={devedor.fase} size="lg" />
      </View>

      {/* Dados Pessoais */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Dados Pessoais</Text>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <InfoRow label="CPF/CNPJ" value={formatarCpfCnpj(devedor.cpfCnpj)} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Telefone" value={devedor.telefone || '—'} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Cad. Municipal" value={devedor.cadastroMunicipal || '—'} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Ano da Dívida" value={devedor.anoDivida || '—'} foreground={colors.foreground} muted={colors.muted} />
      </View>

      {/* Dados Financeiros */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Dados Financeiros</Text>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.valorDestaque}>
          <Text style={[styles.valorLabel, { color: colors.muted }]}>Valor da Dívida</Text>
          <Text style={[styles.valorNum, { color: colors.primary }]}>{formatarValor(devedor.valor)}</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Valor Pago" value={formatarValor(devedor.valorPago || 0)} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Juros" value={formatarValor(devedor.juros || 0)} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Multas" value={formatarValor(devedor.multas || 0)} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={[styles.saldoDevedorBox, { backgroundColor: colors.background, borderColor: colors.primary, borderWidth: 2 }]}>
          <Text style={[styles.saldoDevedorLabel, { color: colors.muted }]}>Saldo Devedor</Text>
          <Text style={[styles.saldoDevedorNum, { color: colors.primary }]}>{formatarValor((devedor.valor || 0) + (devedor.juros || 0) + (devedor.multas || 0) - (devedor.valorPago || 0))}</Text>
          <Text style={[styles.saldoDevedorSub, { color: colors.muted }]}>Valor Original + Juros + Multas - Valor Pago</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Parcelamento" value={devedor.parcelamento || '—'} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Refis 2025" value={devedor.refis2025 || '—'} foreground={colors.foreground} muted={colors.muted} />
      </View>

      {/* Datas */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Datas</Text>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <InfoRow label="Notificação" value={formatDate(devedor.dataNotificacao)} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Fim da Notificação" value={formatDate(devedor.dataFimNotificacao)} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Pagamento (Notif.)" value={formatDate(devedor.dataPagamentoNotificacao)} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Envio ao Cartório" value={formatDate(devedor.dataEnvioCartorio)} foreground={colors.foreground} muted={colors.muted} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow label="Pagamento (Cartório)" value={formatDate(devedor.dataPagamentoCartorio)} foreground={colors.foreground} muted={colors.muted} />
      </View>

      {/* Histórico de Fases */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Histórico de Fases</Text>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {[...devedor.historicoFases].reverse().map((h, idx) => {
          const config = FASES_CONFIG[h.fase];
          return (
            <View key={idx} style={[styles.historicoItem, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
              <View style={[styles.historicoDot, { backgroundColor: config.color }]} />
              <View style={styles.historicoInfo}>
                <Text style={[styles.historicoFase, { color: config.color }]}>{config.label}</Text>
                <Text style={[styles.historicoData, { color: colors.muted }]}>
                  {new Date(h.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </Text>
                {h.observacao && (
                  <Text style={[styles.historicoObs, { color: colors.muted }]}>{h.observacao}</Text>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </>
  );

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }, isDesktopWeb && styles.headerDesktop]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <IconSymbol name="chevron.left" size={24} color={colors.primary} />
          {isDesktopWeb && <Text style={[styles.backLabel, { color: colors.primary }]}>Voltar</Text>}
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }, isDesktopWeb && styles.headerTitleDesktop]} numberOfLines={1}>
          {isDesktopWeb ? devedor.nome : 'Detalhes'}
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => router.push({ pathname: '/cadastro' as never, params: { id: devedor.id } })}
            style={[styles.iconBtn, isDesktopWeb && styles.iconBtnDesktop, isDesktopWeb && { borderColor: colors.border }]}
          >
            <IconSymbol name="pencil" size={18} color={colors.primary} />
            {isDesktopWeb && <Text style={[styles.iconBtnLabel, { color: colors.primary }]}>Editar</Text>}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={confirmarExclusao}
            style={[styles.iconBtn, isDesktopWeb && styles.iconBtnDesktop, isDesktopWeb && { borderColor: colors.error + '60' }]}
          >
            <IconSymbol name="trash" size={18} color={colors.error} />
            {isDesktopWeb && <Text style={[styles.iconBtnLabel, { color: colors.error }]}>Excluir</Text>}
          </TouchableOpacity>
        </View>
      </View>

      {isDesktopWeb ? (
        // Desktop: 2 colunas
        <View style={styles.desktopContainer}>
          {/* Coluna esquerda: dados */}
          <ScrollView
            style={styles.desktopLeft}
            contentContainerStyle={styles.desktopLeftContent}
            showsVerticalScrollIndicator={false}
          >
            <DadosDevedor />
            <View style={styles.bottomSpace} />
          </ScrollView>

          {/* Coluna direita: painel de fase */}
          <View style={styles.desktopRight}>
            <FasePanel />
          </View>
        </View>
      ) : (
        // Mobile: layout original
        <>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <DadosDevedor />

            {/* Botão Mudar Fase (mobile) */}
            <TouchableOpacity
              style={[styles.mudarFaseBtn, { backgroundColor: colors.primary }]}
              onPress={() => setModalVisible(true)}
            >
              <IconSymbol name="arrow.up.arrow.down" size={18} color="#fff" />
              <Text style={styles.mudarFaseBtnText}>Mudar Fase</Text>
            </TouchableOpacity>

            <View style={styles.bottomSpace} />
          </ScrollView>

          {/* Modal Mudar Fase (mobile) */}
          <Modal
            visible={modalVisible}
            transparent
            animationType="slide"
            onRequestClose={() => setModalVisible(false)}
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setModalVisible(false)}
            >
              <TouchableOpacity
                activeOpacity={1}
                style={[styles.modalSheet, { backgroundColor: colors.surface }]}
              >
                <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
                <FasePanel />
              </TouchableOpacity>
            </TouchableOpacity>
          </Modal>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  headerDesktop: {
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4 },
  backLabel: { fontSize: 15, fontWeight: '500' },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '600' },
  headerTitleDesktop: { fontSize: 20 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: { padding: 4 },
  iconBtnDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  iconBtnLabel: { fontSize: 14, fontWeight: '500' },
  // Desktop layout
  desktopContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  desktopLeft: {
    flex: 1,
  },
  desktopLeftContent: {
    padding: 24,
    gap: 8,
  },
  desktopRight: {
    width: 320,
    padding: 20,
    paddingTop: 24,
  },
  // Mobile layout
  scroll: { flex: 1 },
  content: { padding: 16, gap: 8 },
  // Cards
  card: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    marginBottom: 4,
  },
  nome: { fontSize: 20, fontWeight: '700', marginBottom: 10 },
  mudarFaseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    padding: 14,
    gap: 8,
    marginBottom: 4,
    marginTop: 8,
  },
  mudarFaseBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  sectionTitle: { fontSize: 15, fontWeight: '600', marginTop: 8, marginBottom: 4 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  infoLabel: { fontSize: 14 },
  infoValue: { fontSize: 14, fontWeight: '500', textAlign: 'right', flex: 1, marginLeft: 16 },
  divider: { height: 1, marginVertical: 2 },
  valorDestaque: { alignItems: 'center', paddingVertical: 8 },
  valorLabel: { fontSize: 13 },
  valorNum: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5, marginTop: 4 },
  saldoDevedorBox: { borderRadius: 10, padding: 14, marginVertical: 4 },
  saldoDevedorLabel: { fontSize: 12, marginBottom: 6 },
  saldoDevedorNum: { fontSize: 24, fontWeight: '700', marginBottom: 4 },
  saldoDevedorSub: { fontSize: 11 },
  historicoItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    gap: 12,
  },
  historicoDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  historicoInfo: { flex: 1 },
  historicoFase: { fontSize: 14, fontWeight: '600' },
  historicoData: { fontSize: 12, marginTop: 2 },
  historicoObs: { fontSize: 12, marginTop: 2, fontStyle: 'italic' },
  notFound: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  bottomSpace: { height: 40 },
  // Fase panel
  fasePanel: {
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    gap: 8,
  },
  fasePanelTitle: { fontSize: 16, fontWeight: '700', marginBottom: 2 },
  fasePanelSub: { fontSize: 13, marginBottom: 8 },
  faseOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
  },
  faseOptionDot: { width: 10, height: 10, borderRadius: 5 },
  faseOptionLabel: { flex: 1, fontSize: 14, fontWeight: '500' },
  faseAtualTag: { fontSize: 12 },
  obsInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    marginTop: 4,
    minHeight: 60,
  },
  confirmarBtn: {
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  confirmarBtnText: { fontSize: 15, fontWeight: '600' },
  // Mobile modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
    gap: 8,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 8,
  },
});

import React, { useState, useMemo } from 'react';
import {
  ScrollView,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/screen-container';
import { useDevedores } from '@/context/DevedoresContext';
import { FaseDevedor, FASES_CONFIG, detectarFaseAutomatica, parsearValor } from '@/types/divida';
import { useColors } from '@/hooks/use-colors';
import { IconSymbol } from '@/components/ui/icon-symbol';

const FASES_ORDEM: FaseDevedor[] = ['pendente', 'notificado', 'parcelamento', 'pago', 'juridico', 'protestado'];

function Campo({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  colors,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'phone-pad' | 'decimal-pad';
  multiline?: boolean;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={styles.campo}>
      <Text style={[styles.campoLabel, { color: colors.muted }]}>{label}</Text>
      <TextInput
        style={[
          styles.campoInput,
          { borderColor: colors.border, color: colors.foreground, backgroundColor: colors.surface },
          multiline && styles.campoMultiline,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder || label}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType || 'default'}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
        returnKeyType={multiline ? 'default' : 'done'}
      />
    </View>
  );
}

export default function CadastroScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { devedores, adicionarDevedor, atualizarDevedor } = useDevedores();
  const colors = useColors();
  const router = useRouter();

  const devedorExistente = useMemo(
    () => (id ? devedores.find(d => d.id === id) : null),
    [id, devedores]
  );

  const [nome, setNome] = useState(devedorExistente?.nome || '');
  const [cpfCnpj, setCpfCnpj] = useState(devedorExistente?.cpfCnpj || '');
  const [valor, setValor] = useState(
    devedorExistente ? (devedorExistente.valor / 100).toFixed(2).replace('.', ',') : ''
  );
  const [telefone, setTelefone] = useState(devedorExistente?.telefone || '');
  const [anoDivida, setAnoDivida] = useState(devedorExistente?.anoDivida || '');
  const [cadastroMunicipal, setCadastroMunicipal] = useState(devedorExistente?.cadastroMunicipal || '');
  const [parcelamento, setParcelamento] = useState(devedorExistente?.parcelamento || '');
  const [refis2025, setRefis2025] = useState(devedorExistente?.refis2025 || '');
  const [dataNotificacao, setDataNotificacao] = useState(devedorExistente?.dataNotificacao || '');
  const [dataFimNotificacao, setDataFimNotificacao] = useState(devedorExistente?.dataFimNotificacao || '');
  const [dataPagamentoNotificacao, setDataPagamentoNotificacao] = useState(devedorExistente?.dataPagamentoNotificacao || '');
  const [dataEnvioCartorio, setDataEnvioCartorio] = useState(devedorExistente?.dataEnvioCartorio || '');
  const [dataPagamentoCartorio, setDataPagamentoCartorio] = useState(devedorExistente?.dataPagamentoCartorio || '');
  const [faseManual, setFaseManual] = useState<FaseDevedor | null>(null);
  const [salvando, setSalvando] = useState(false);

  const faseSugerida = useMemo(() => detectarFaseAutomatica({
    parcelamento: parcelamento || undefined,
    refis2025: refis2025 || undefined,
    dataNotificacao: dataNotificacao || undefined,
    dataPagamentoNotificacao: dataPagamentoNotificacao || undefined,
    dataEnvioCartorio: dataEnvioCartorio || undefined,
    dataPagamentoCartorio: dataPagamentoCartorio || undefined,
  }), [parcelamento, refis2025, dataNotificacao, dataPagamentoNotificacao, dataEnvioCartorio, dataPagamentoCartorio]);

  const faseAtual = faseManual || faseSugerida;

  const salvar = async () => {
    if (!nome.trim()) {
      Alert.alert('Atenção', 'O nome é obrigatório.');
      return;
    }
    setSalvando(true);
    try {
      const valorCentavos = parsearValor(valor.replace(',', '.') || '0');
      const dados = {
        nome: nome.trim(),
        cpfCnpj: cpfCnpj.trim(),
        valor: valorCentavos,
        telefone: telefone.trim() || undefined,
        anoDivida: anoDivida.trim() || undefined,
        cadastroMunicipal: cadastroMunicipal.trim() || undefined,
        parcelamento: parcelamento.trim() || undefined,
        refis2025: refis2025.trim() || undefined,
        dataNotificacao: dataNotificacao.trim() || undefined,
        dataFimNotificacao: dataFimNotificacao.trim() || undefined,
        dataPagamentoNotificacao: dataPagamentoNotificacao.trim() || undefined,
        dataEnvioCartorio: dataEnvioCartorio.trim() || undefined,
        dataPagamentoCartorio: dataPagamentoCartorio.trim() || undefined,
        fase: faseAtual,
      };

      if (devedorExistente) {
        await atualizarDevedor({
          ...devedorExistente,
          ...dados,
          atualizadoEm: new Date().toISOString(),
        });
      } else {
        await adicionarDevedor(dados);
      }
      router.back();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <IconSymbol name="xmark" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            {devedorExistente ? 'Editar Devedor' : 'Novo Devedor'}
          </Text>
          <TouchableOpacity
            style={[styles.salvarBtn, { backgroundColor: salvando ? colors.border : colors.primary }]}
            onPress={salvar}
            disabled={salvando}
          >
            <Text style={[styles.salvarBtnText, { color: salvando ? colors.muted : '#fff' }]}>
              {salvando ? 'Salvando...' : 'Salvar'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Fase Automática */}
          <View style={[styles.faseCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.faseCardTitle, { color: colors.foreground }]}>
              Fase Atual
            </Text>
            <Text style={[styles.faseCardSub, { color: colors.muted }]}>
              {faseManual ? 'Definida manualmente' : 'Detectada automaticamente'}
            </Text>
            <View style={styles.fasesRow}>
              {FASES_ORDEM.map((fase) => {
                const config = FASES_CONFIG[fase];
                const isAtiva = fase === faseAtual;
                return (
                  <TouchableOpacity
                    key={fase}
                    style={[
                      styles.faseChip,
                      {
                        backgroundColor: isAtiva ? config.color : colors.background,
                        borderColor: isAtiva ? config.color : colors.border,
                      },
                    ]}
                    onPress={() => setFaseManual(fase === faseSugerida && !faseManual ? null : fase)}
                  >
                    <Text style={[styles.faseChipText, { color: isAtiva ? '#fff' : colors.muted }]}>
                      {config.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {faseManual && (
              <TouchableOpacity onPress={() => setFaseManual(null)}>
                <Text style={[styles.resetFase, { color: colors.primary }]}>
                  Usar detecção automática
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Dados Pessoais */}
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Dados Pessoais</Text>
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Campo label="Nome *" value={nome} onChangeText={setNome} colors={colors} />
            <Campo label="CPF/CNPJ" value={cpfCnpj} onChangeText={setCpfCnpj} colors={colors} />
            <Campo label="Telefone" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" colors={colors} />
            <Campo label="Cadastro Municipal" value={cadastroMunicipal} onChangeText={setCadastroMunicipal} colors={colors} />
            <Campo label="Ano da Dívida" value={anoDivida} onChangeText={setAnoDivida} colors={colors} />
          </View>

          {/* Dados Financeiros */}
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Dados Financeiros</Text>
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Campo label="Valor (R$)" value={valor} onChangeText={setValor} keyboardType="decimal-pad" placeholder="0,00" colors={colors} />
            <Campo label="Parcelamento" value={parcelamento} onChangeText={setParcelamento} colors={colors} />
            <Campo label="Refis 2025" value={refis2025} onChangeText={setRefis2025} colors={colors} />
          </View>

          {/* Datas */}
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Datas (AAAA-MM-DD)</Text>
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Campo label="Data da Notificação" value={dataNotificacao} onChangeText={setDataNotificacao} placeholder="2025-08-28" colors={colors} />
            <Campo label="Fim da Notificação" value={dataFimNotificacao} onChangeText={setDataFimNotificacao} placeholder="2025-09-11" colors={colors} />
            <Campo label="Pagamento (Notificação)" value={dataPagamentoNotificacao} onChangeText={setDataPagamentoNotificacao} placeholder="2025-09-04" colors={colors} />
            <Campo label="Envio ao Cartório" value={dataEnvioCartorio} onChangeText={setDataEnvioCartorio} placeholder="2025-10-01" colors={colors} />
            <Campo label="Pagamento (Cartório)" value={dataPagamentoCartorio} onChangeText={setDataPagamentoCartorio} placeholder="2025-10-15" colors={colors} />
          </View>

          <View style={styles.bottomSpace} />
        </ScrollView>
      </KeyboardAvoidingView>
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
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '600' },
  salvarBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  salvarBtnText: { fontSize: 15, fontWeight: '600' },
  scroll: { flex: 1 },
  content: { padding: 16, gap: 8 },
  faseCard: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    gap: 8,
    marginBottom: 4,
  },
  faseCardTitle: { fontSize: 15, fontWeight: '600' },
  faseCardSub: { fontSize: 12 },
  fasesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  faseChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
  },
  faseChipText: { fontSize: 12, fontWeight: '500' },
  resetFase: { fontSize: 13, marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '600', marginTop: 8, marginBottom: 4 },
  section: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    gap: 12,
    marginBottom: 4,
  },
  campo: { gap: 4 },
  campoLabel: { fontSize: 13, fontWeight: '500' },
  campoInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  campoMultiline: { minHeight: 80, textAlignVertical: 'top' },
  bottomSpace: { height: 40 },
});

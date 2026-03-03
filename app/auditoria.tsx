/**
 * Tela de Log de Auditoria — apenas para administradores.
 * Disponível apenas no web (desktop).
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/screen-container';
import { useColors } from '@/hooks/use-colors';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useDevedores } from '@/context/DevedoresContext';
import { Sidebar } from '@/components/Sidebar';
import { useBreakpoint } from '@/hooks/use-breakpoint';

const API_BASE = (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) || 'https://3000-iez68ulx3abcucckb4w72-ff8cc923.us2.manus.computer';
const TRPC_URL = `${API_BASE}/api/trpc`;

interface AuditoriaItem {
  id: number;
  acao: string;
  descricao: string;
  usuarioNome: string | null;
  ip: string | null;
  devedorNome: string | null;
  createdAt: string;
}

const ACAO_LABELS: Record<string, string> = {
  login: 'Login',
  login_falha: 'Login Falha',
  logout: 'Logout',
  criar_usuario: 'Criar Usuário',
  editar_usuario: 'Editar Usuário',
  excluir_usuario: 'Excluir Usuário',
  redefinir_senha: 'Redefinir Senha',
  excluir_devedor: 'Excluir Devedor',
  mudar_fase: 'Mudar Fase',
  esvaziar_lixeira: 'Esvaziar Lixeira',
};

const ACAO_CORES: Record<string, string> = {
  login: '#22C55E',
  login_falha: '#EF4444',
  logout: '#9BA1A6',
  criar_usuario: '#3B82F6',
  editar_usuario: '#F59E0B',
  excluir_usuario: '#EF4444',
  redefinir_senha: '#F59E0B',
  excluir_devedor: '#EF4444',
  mudar_fase: '#8B5CF6',
  esvaziar_lixeira: '#EF4444',
};

export default function AuditoriaScreen() {
  const colors = useColors();
  const router = useRouter();
  const { currentUser } = useDevedores();
  const { isDesktop } = useBreakpoint();
  const isDesktopWeb = Platform.OS === 'web' && isDesktop;

  const [items, setItems] = useState<AuditoriaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtroAcao, setFiltroAcao] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

  const carregar = useCallback(async (pg = 1) => {
    setLoading(true);
    try {
      const input = {
        page: pg,
        pageSize: 50,
        busca: busca || undefined,
        acao: filtroAcao || undefined,
        dataInicio: dataInicio || undefined,
        dataFim: dataFim || undefined,
      };
      const res = await fetch(
        `${TRPC_URL}/auditoria.list?input=${encodeURIComponent(JSON.stringify({ json: input }))}`,
        { credentials: 'include' }
      );
      const data = await res.json();
      if (data.error) throw new Error(data.error.json?.message || 'Erro');
      const result = data.result?.data?.json;
      setItems(result?.items ?? []);
      setTotal(result?.total ?? 0);
      setTotalPages(result?.totalPages ?? 1);
      setPage(pg);
    } catch (err) {
      console.warn('Erro ao carregar auditoria:', err);
    } finally {
      setLoading(false);
    }
  }, [busca, filtroAcao, dataInicio, dataFim]);

  useEffect(() => {
    carregar(1);
  }, []);

  const formatarData = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch { return iso; }
  };

  const exportarCSV = () => {
    if (Platform.OS !== 'web') return;
    const header = 'Data/Hora,Ação,Descrição,Usuário,IP,Devedor\n';
    const rows = items.map(i =>
      `"${formatarData(i.createdAt)}","${ACAO_LABELS[i.acao] ?? i.acao}","${i.descricao.replace(/"/g, '""')}","${i.usuarioNome ?? ''}","${i.ip ?? ''}","${i.devedorNome ?? ''}"`
    ).join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `auditoria_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const content = (
    <ScreenContainer className="p-0">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={styles.headerLeft}>
            {!isDesktopWeb && (
              <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                <IconSymbol name="chevron.left" size={22} color={colors.primary} />
              </TouchableOpacity>
            )}
            <View>
              <Text style={[styles.titulo, { color: colors.foreground }]}>Log de Auditoria</Text>
              <Text style={[styles.subtitulo, { color: colors.muted }]}>{total} registros encontrados</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.exportBtn, { backgroundColor: colors.primary + '18', borderColor: colors.primary + '40' }]}
            onPress={exportarCSV}
          >
            <IconSymbol name="arrow.down.doc.fill" size={16} color={colors.primary} />
            <Text style={[styles.exportBtnText, { color: colors.primary }]}>Exportar CSV</Text>
          </TouchableOpacity>
        </View>

        {/* Filtros */}
        <View style={[styles.filtros, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.filtroRow}>
            <View style={[styles.buscaWrap, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <IconSymbol name="magnifyingglass" size={16} color={colors.muted} />
              <TextInput
                style={[styles.buscaInput, { color: colors.foreground }]}
                placeholder="Buscar por usuário, devedor ou descrição..."
                placeholderTextColor={colors.muted}
                value={busca}
                onChangeText={setBusca}
                returnKeyType="search"
                onSubmitEditing={() => carregar(1)}
              />
            </View>
            <TouchableOpacity
              style={[styles.filtrarBtn, { backgroundColor: colors.primary }]}
              onPress={() => carregar(1)}
            >
              <Text style={styles.filtrarBtnText}>Filtrar</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.filtroRow}>
            {/* Filtro por ação */}
            <View style={[styles.selectWrap, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <IconSymbol name="list.bullet" size={14} color={colors.muted} />
              <TextInput
                style={[styles.selectInput, { color: colors.foreground }]}
                placeholder="Tipo de ação (ex: login)"
                placeholderTextColor={colors.muted}
                value={filtroAcao}
                onChangeText={setFiltroAcao}
              />
            </View>
            {/* Data início */}
            <View style={[styles.dataWrap, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <TextInput
                style={[styles.dataInput, { color: colors.foreground }]}
                placeholder="De: AAAA-MM-DD"
                placeholderTextColor={colors.muted}
                value={dataInicio}
                onChangeText={setDataInicio}
              />
            </View>
            {/* Data fim */}
            <View style={[styles.dataWrap, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <TextInput
                style={[styles.dataInput, { color: colors.foreground }]}
                placeholder="Até: AAAA-MM-DD"
                placeholderTextColor={colors.muted}
                value={dataFim}
                onChangeText={setDataFim}
              />
            </View>
          </View>
        </View>

        {/* Tabela */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.muted }]}>Carregando...</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyBox}>
            <IconSymbol name="doc.text.fill" size={40} color={colors.muted} />
            <Text style={[styles.emptyText, { color: colors.muted }]}>Nenhum registro encontrado</Text>
          </View>
        ) : (
          <View style={[styles.tabela, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {/* Cabeçalho */}
            <View style={[styles.tabelaHeader, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
              <Text style={[styles.colData, styles.thText, { color: colors.muted }]}>Data/Hora</Text>
              <Text style={[styles.colAcao, styles.thText, { color: colors.muted }]}>Ação</Text>
              <Text style={[styles.colDesc, styles.thText, { color: colors.muted }]}>Descrição</Text>
              <Text style={[styles.colUser, styles.thText, { color: colors.muted }]}>Usuário</Text>
              <Text style={[styles.colIp, styles.thText, { color: colors.muted }]}>IP</Text>
            </View>

            {/* Linhas */}
            {items.map((item, idx) => {
              const cor = ACAO_CORES[item.acao] ?? colors.muted;
              const label = ACAO_LABELS[item.acao] ?? item.acao;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.tabelaRow,
                    { borderBottomColor: colors.border },
                    idx % 2 === 0 ? { backgroundColor: colors.surface } : { backgroundColor: colors.background },
                  ]}
                >
                  <Text style={[styles.colData, styles.tdText, { color: colors.muted }]}>
                    {formatarData(item.createdAt)}
                  </Text>
                  <View style={styles.colAcao}>
                    <View style={[styles.acaoBadge, { backgroundColor: cor + '22' }]}>
                      <Text style={[styles.acaoBadgeText, { color: cor }]}>{label}</Text>
                    </View>
                  </View>
                  <Text style={[styles.colDesc, styles.tdText, { color: colors.foreground }]} numberOfLines={2}>
                    {item.descricao}
                  </Text>
                  <Text style={[styles.colUser, styles.tdText, { color: colors.foreground }]}>
                    {item.usuarioNome ?? '—'}
                  </Text>
                  <Text style={[styles.colIp, styles.tdText, { color: colors.muted }]}>
                    {item.ip ?? '—'}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Paginação */}
        {totalPages > 1 && (
          <View style={styles.paginacao}>
            <TouchableOpacity
              style={[styles.pgBtn, { backgroundColor: colors.surface, borderColor: colors.border }, page <= 1 && styles.pgBtnDisabled]}
              onPress={() => page > 1 && carregar(page - 1)}
              disabled={page <= 1}
            >
              <IconSymbol name="chevron.left" size={16} color={page <= 1 ? colors.muted : colors.primary} />
            </TouchableOpacity>
            <Text style={[styles.pgInfo, { color: colors.foreground }]}>
              Página {page} de {totalPages}
            </Text>
            <TouchableOpacity
              style={[styles.pgBtn, { backgroundColor: colors.surface, borderColor: colors.border }, page >= totalPages && styles.pgBtnDisabled]}
              onPress={() => page < totalPages && carregar(page + 1)}
              disabled={page >= totalPages}
            >
              <IconSymbol name="chevron.right" size={16} color={page >= totalPages ? colors.muted : colors.primary} />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );

  if (isDesktopWeb) {
    return (
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <Sidebar />
        <View style={{ flex: 1 }}>{content}</View>
      </View>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 20, gap: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { padding: 4 },
  titulo: { fontSize: 22, fontWeight: '700', letterSpacing: -0.5 },
  subtitulo: { fontSize: 13, marginTop: 2 },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  exportBtnText: { fontSize: 13, fontWeight: '600' },
  filtros: {
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  filtroRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  buscaWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  buscaInput: { flex: 1, fontSize: 14 },
  filtrarBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  filtrarBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  selectWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  selectInput: { flex: 1, fontSize: 13 },
  dataWrap: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dataInput: { fontSize: 13 },
  loadingBox: { alignItems: 'center', gap: 12, paddingVertical: 40 },
  loadingText: { fontSize: 14 },
  emptyBox: { alignItems: 'center', gap: 12, paddingVertical: 60 },
  emptyText: { fontSize: 15 },
  tabela: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tabelaHeader: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  tabelaRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    alignItems: 'center',
  },
  thText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  tdText: { fontSize: 13 },
  colData: { width: 130 },
  colAcao: { width: 130 },
  colDesc: { flex: 1, paddingHorizontal: 8 },
  colUser: { width: 120 },
  colIp: { width: 110 },
  acaoBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  acaoBadgeText: { fontSize: 11, fontWeight: '600' },
  paginacao: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 8,
  },
  pgBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pgBtnDisabled: { opacity: 0.4 },
  pgInfo: { fontSize: 14, fontWeight: '500' },
});

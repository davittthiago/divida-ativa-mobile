import React, { useState } from 'react';
import {
  FlatList,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/screen-container';
import { useDevedores } from '@/context/DevedoresContext';
import { FaseBadge } from '@/components/FaseBadge';
import { FaseDevedor, FASES_CONFIG, formatarValor, formatarCpfCnpj } from '@/types/divida';
import { useColors } from '@/hooks/use-colors';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useBreakpoint } from '@/hooks/use-breakpoint';

const FASES_FILTRO: Array<{ key: FaseDevedor | 'todos'; label: string }> = [
  { key: 'todos', label: 'Todos' },
  { key: 'pendente', label: 'Pendente' },
  { key: 'notificado', label: 'Notificado' },
  { key: 'parcelamento', label: 'Refis/Parc.' },
  { key: 'pago', label: 'Pago' },
  { key: 'juridico', label: 'Jurídico' },
  { key: 'protestado', label: 'Protestado' },
];

export default function DevedoresScreen() {
  const { devedoresFiltrados, loading, busca, setBusca, filtroFase, setFiltroFase } = useDevedores();
  const colors = useColors();
  const router = useRouter();
  const { isDesktop } = useBreakpoint();
  const isDesktopWeb = Platform.OS === 'web' && isDesktop;
  const [sortField, setSortField] = useState<'nome' | 'valor' | 'anoDivida'>('nome');
  const [sortAsc, setSortAsc] = useState(true);

  const sorted = [...devedoresFiltrados].sort((a, b) => {
    if (sortField === 'valor') return sortAsc ? a.valor - b.valor : b.valor - a.valor;
    if (sortField === 'anoDivida') return sortAsc
      ? (a.anoDivida || '').localeCompare(b.anoDivida || '')
      : (b.anoDivida || '').localeCompare(a.anoDivida || '');
    return sortAsc ? a.nome.localeCompare(b.nome) : b.nome.localeCompare(a.nome);
  });

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) setSortAsc(!sortAsc);
    else { setSortField(field); setSortAsc(true); }
  };

  const SortIcon = ({ field }: { field: typeof sortField }) => {
    if (sortField !== field) return <IconSymbol name="arrow.up.arrow.down" size={12} color={colors.muted} />;
    return <IconSymbol name={sortAsc ? 'chevron.up' : 'chevron.down'} size={12} color={colors.primary} />;
  };

  // Mobile card renderer
  const renderCard = ({ item }: { item: typeof devedoresFiltrados[0] }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      onPress={() => router.push({ pathname: '/devedor/[id]' as never, params: { id: item.id } })}
    >
      <View style={styles.cardHeader}>
        <Text style={[styles.cardNome, { color: colors.foreground }]} numberOfLines={1}>
          {item.nome}
        </Text>
        <FaseBadge fase={item.fase} size="sm" />
      </View>
      <View style={styles.cardRow}>
        <Text style={[styles.cardInfo, { color: colors.muted }]}>
          {formatarCpfCnpj(item.cpfCnpj) || 'Sem CPF/CNPJ'}
        </Text>
        <Text style={[styles.cardValor, { color: colors.primary }]}>
          {formatarValor(item.valor)}
        </Text>
      </View>
      {(item.cadastroMunicipal || item.anoDivida) && (
        <View style={styles.cardRow}>
          {item.cadastroMunicipal && (
            <Text style={[styles.cardMeta, { color: colors.muted }]}>Cad: {item.cadastroMunicipal}</Text>
          )}
          {item.anoDivida && (
            <Text style={[styles.cardMeta, { color: colors.muted }]}>Ano: {item.anoDivida}</Text>
          )}
        </View>
      )}
    </TouchableOpacity>
  );

  const headerBar = (
    <View style={[styles.header, { borderBottomColor: colors.border }, isDesktopWeb && styles.headerDesktop]}>
      {/* Busca */}
      <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.border }, isDesktopWeb && styles.searchBarDesktop]}>
        <IconSymbol name="magnifyingglass" size={18} color={colors.muted} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          placeholder="Buscar por nome, CPF/CNPJ..."
          placeholderTextColor={colors.muted}
          value={busca}
          onChangeText={setBusca}
          returnKeyType="search"
        />
        {busca.length > 0 && (
          <TouchableOpacity onPress={() => setBusca('')}>
            <IconSymbol name="xmark.circle.fill" size={18} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filtros por fase */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtrosContainer}
      >
        {FASES_FILTRO.map((item) => {
          const isActive = filtroFase === item.key;
          const config = item.key !== 'todos' ? FASES_CONFIG[item.key] : null;
          const activeColor = config?.color ?? colors.primary;
          return (
            <TouchableOpacity
              key={item.key}
              style={[
                styles.filtroChip,
                {
                  backgroundColor: isActive ? activeColor : colors.surface,
                  borderColor: isActive ? activeColor : colors.border,
                },
              ]}
              onPress={() => setFiltroFase(item.key)}
            >
              <Text style={[styles.filtroLabel, { color: isActive ? '#fff' : colors.muted }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {isDesktopWeb && (
        <TouchableOpacity
          style={[styles.addBtnDesktop, { backgroundColor: colors.primary }]}
          onPress={() => router.push('/cadastro' as never)}
        >
          <IconSymbol name="plus" size={18} color="#fff" />
          <Text style={styles.addBtnLabel}>Novo Devedor</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (loading) {
    return (
      <ScreenContainer>
        {headerBar}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </ScreenContainer>
    );
  }

  // Desktop: tabela
  if (isDesktopWeb) {
    return (
      <ScreenContainer>
        {headerBar}
        <View style={[styles.tableWrapper, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {/* Cabeçalho da tabela */}
          <View style={[styles.tableHeadRow, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
            <TouchableOpacity style={[styles.tableHeadCell, { flex: 3 }]} onPress={() => toggleSort('nome')}>
              <Text style={[styles.tableHeadText, { color: colors.muted }]}>Nome</Text>
              <SortIcon field="nome" />
            </TouchableOpacity>
            <View style={[styles.tableHeadCell, { flex: 2 }]}>
              <Text style={[styles.tableHeadText, { color: colors.muted }]}>CPF/CNPJ</Text>
            </View>
            <View style={[styles.tableHeadCell, { flex: 1.5 }]}>
              <Text style={[styles.tableHeadText, { color: colors.muted }]}>Cadastro Mun.</Text>
            </View>
            <TouchableOpacity style={[styles.tableHeadCell, { flex: 1 }]} onPress={() => toggleSort('anoDivida')}>
              <Text style={[styles.tableHeadText, { color: colors.muted }]}>Ano</Text>
              <SortIcon field="anoDivida" />
            </TouchableOpacity>
            <TouchableOpacity style={[styles.tableHeadCell, { flex: 2, justifyContent: 'flex-end' }]} onPress={() => toggleSort('valor')}>
              <Text style={[styles.tableHeadText, { color: colors.muted }]}>Valor</Text>
              <SortIcon field="valor" />
            </TouchableOpacity>
            <View style={[styles.tableHeadCell, { flex: 1.5, justifyContent: 'center' }]}>
              <Text style={[styles.tableHeadText, { color: colors.muted }]}>Fase</Text>
            </View>
          </View>

          {/* Contador */}
          <View style={[styles.tableCountRow, { borderBottomColor: colors.border }]}>
            <Text style={[styles.tableCountText, { color: colors.muted }]}>
              {sorted.length} resultado{sorted.length !== 1 ? 's' : ''}
            </Text>
          </View>

          {/* Linhas */}
          <FlatList
            data={sorted}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <IconSymbol name="person.2.fill" size={48} color={colors.muted} />
                <Text style={[styles.emptyText, { color: colors.muted }]}>Nenhum devedor encontrado</Text>
              </View>
            }
            renderItem={({ item, index }) => (
              <TouchableOpacity
                style={[
                  styles.tableRow,
                  index % 2 === 0 && { backgroundColor: colors.background + '50' },
                  index < sorted.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                ]}
                onPress={() => router.push({ pathname: '/devedor/[id]' as never, params: { id: item.id } })}
              >
                <Text style={[styles.tableCell, { color: colors.foreground, flex: 3, fontWeight: '500' }]} numberOfLines={1}>
                  {item.nome}
                </Text>
                <Text style={[styles.tableCell, { color: colors.muted, flex: 2 }]} numberOfLines={1}>
                  {formatarCpfCnpj(item.cpfCnpj) || '—'}
                </Text>
                <Text style={[styles.tableCell, { color: colors.muted, flex: 1.5 }]} numberOfLines={1}>
                  {item.cadastroMunicipal || '—'}
                </Text>
                <Text style={[styles.tableCell, { color: colors.muted, flex: 1 }]}>
                  {item.anoDivida || '—'}
                </Text>
                <Text style={[styles.tableCell, { color: colors.primary, flex: 2, textAlign: 'right', fontWeight: '600' }]}>
                  {formatarValor(item.valor)}
                </Text>
                <View style={{ flex: 1.5, alignItems: 'center' }}>
                  <FaseBadge fase={item.fase} size="sm" />
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      </ScreenContainer>
    );
  }

  // Mobile: cards
  return (
    <ScreenContainer>
      {/* Header mobile */}
      <View style={[styles.headerMobile, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Devedores</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => router.push('/cadastro' as never)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <IconSymbol name="plus" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Busca mobile */}
      <View style={[styles.searchBarMobile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <IconSymbol name="magnifyingglass" size={18} color={colors.muted} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          placeholder="Buscar por nome, CPF/CNPJ..."
          placeholderTextColor={colors.muted}
          value={busca}
          onChangeText={setBusca}
          returnKeyType="search"
        />
        {busca.length > 0 && (
          <TouchableOpacity onPress={() => setBusca('')}>
            <IconSymbol name="xmark.circle.fill" size={18} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filtros mobile */}
      <FlatList
        horizontal
        data={FASES_FILTRO}
        keyExtractor={(item) => item.key}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtrosContainer}
        renderItem={({ item }) => {
          const isActive = filtroFase === item.key;
          const config = item.key !== 'todos' ? FASES_CONFIG[item.key] : null;
          const activeColor = config?.color ?? colors.primary;
          return (
            <TouchableOpacity
              style={[
                styles.filtroChip,
                { backgroundColor: isActive ? activeColor : colors.surface, borderColor: isActive ? activeColor : colors.border },
              ]}
              onPress={() => setFiltroFase(item.key)}
            >
              <Text style={[styles.filtroLabel, { color: isActive ? '#fff' : colors.muted }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      <FlatList
        data={devedoresFiltrados}
        keyExtractor={(item) => item.id}
        renderItem={renderCard}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <IconSymbol name="person.2.fill" size={48} color={colors.muted} />
            <Text style={[styles.emptyText, { color: colors.muted }]}>Nenhum devedor encontrado</Text>
          </View>
        }
        ListHeaderComponent={
          <Text style={[styles.countText, { color: colors.muted }]}>
            {devedoresFiltrados.length} resultado{devedoresFiltrados.length !== 1 ? 's' : ''}
          </Text>
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  // Header desktop
  header: {
    borderBottomWidth: 1,
    gap: 10,
  },
  headerDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
    gap: 12,
  },
  // Header mobile
  headerMobile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 22, fontWeight: '700' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
    gap: 6,
    flexShrink: 0,
  },
  addBtnLabel: { color: '#fff', fontSize: 14, fontWeight: '600' },
  // Search
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
    flex: 1,
  },
  searchBarDesktop: { minWidth: 260, maxWidth: 380 },
  searchBarMobile: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 4,
  },
  searchInput: { flex: 1, fontSize: 15 },
  filtrosContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filtroChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  filtroLabel: { fontSize: 13, fontWeight: '500' },
  // Table
  tableWrapper: {
    flex: 1,
    marginHorizontal: 24,
    marginBottom: 16,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tableHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  tableHeadCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tableHeadText: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  tableCountRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  tableCountText: { fontSize: 12 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  tableCell: { fontSize: 14 },
  // Mobile cards
  listContent: { padding: 16, paddingTop: 4, gap: 10, paddingBottom: 80 },
  card: {
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardNome: { fontSize: 15, fontWeight: '600', flex: 1 },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardInfo: { fontSize: 13 },
  cardValor: { fontSize: 14, fontWeight: '600' },
  cardMeta: { fontSize: 12 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 16 },
  countText: { fontSize: 13, marginBottom: 8 },
});

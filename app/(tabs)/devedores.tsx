import React, { useState } from 'react';
import {
  FlatList,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/screen-container';
import { useDevedores } from '@/context/DevedoresContext';
import { FaseBadge } from '@/components/FaseBadge';
import { FaseDevedor, FASES_CONFIG, formatarValor, formatarCpfCnpj } from '@/types/divida';
import { useColors } from '@/hooks/use-colors';
import { IconSymbol } from '@/components/ui/icon-symbol';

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
  const [buscaAtiva, setBuscaAtiva] = useState(false);

  const renderItem = ({ item }: { item: ReturnType<typeof useDevedores>['devedores'][0] }) => (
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
            <Text style={[styles.cardMeta, { color: colors.muted }]}>
              Cad: {item.cadastroMunicipal}
            </Text>
          )}
          {item.anoDivida && (
            <Text style={[styles.cardMeta, { color: colors.muted }]}>
              Ano: {item.anoDivida}
            </Text>
          )}
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        {buscaAtiva ? (
          <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <IconSymbol name="magnifyingglass" size={18} color={colors.muted} />
            <TextInput
              style={[styles.searchInput, { color: colors.foreground }]}
              placeholder="Buscar por nome, CPF/CNPJ..."
              placeholderTextColor={colors.muted}
              value={busca}
              onChangeText={setBusca}
              autoFocus
              returnKeyType="search"
            />
            <TouchableOpacity onPress={() => { setBusca(''); setBuscaAtiva(false); }}>
              <IconSymbol name="xmark.circle.fill" size={18} color={colors.muted} />
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>Devedores</Text>
            <View style={styles.headerActions}>
              <TouchableOpacity onPress={() => setBuscaAtiva(true)} style={styles.iconBtn}>
                <IconSymbol name="magnifyingglass" size={22} color={colors.foreground} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/cadastro' as never)}
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
              >
                <IconSymbol name="plus" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* Filtros por fase */}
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
                {
                  backgroundColor: isActive ? activeColor : colors.surface,
                  borderColor: isActive ? activeColor : colors.border,
                },
              ]}
              onPress={() => setFiltroFase(item.key)}
            >
              <Text
                style={[
                  styles.filtroLabel,
                  { color: isActive ? '#fff' : colors.muted },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* Lista */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={devedoresFiltrados}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <IconSymbol name="person.2.fill" size={48} color={colors.muted} />
              <Text style={[styles.emptyText, { color: colors.muted }]}>
                Nenhum devedor encontrado
              </Text>
            </View>
          }
          ListHeaderComponent={
            <Text style={[styles.countText, { color: colors.muted }]}>
              {devedoresFiltrados.length} resultado{devedoresFiltrados.length !== 1 ? 's' : ''}
            </Text>
          }
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 22, fontWeight: '700' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: { padding: 4 },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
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

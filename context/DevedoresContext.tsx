import React, { createContext, useContext, useEffect, useReducer, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { Devedor, FaseDevedor, HistoricoFase } from '@/types/divida';

// ─── Configuração da API ──────────────────────────────────────────────────────
const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'https://3000-iez68ulx3abcucckb4w72-ff8cc923.us2.manus.computer';
const TRPC_URL = `${API_BASE}/api/trpc`;
const STORAGE_KEY = '@divida_ativa:devedores_cache';
const SESSION_KEY = '@divida_ativa:session';
const SYNC_INTERVAL = 30_000; // 30 segundos

// ─── Chamada tRPC simplificada ────────────────────────────────────────────────
async function trpcQuery(procedure: string, input?: unknown, sessionToken?: string) {
  const url = `${TRPC_URL}/${procedure}${input !== undefined ? `?input=${encodeURIComponent(JSON.stringify({ json: input }))}` : ''}`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (sessionToken) headers['Cookie'] = `divida_local_session=${sessionToken}`;
  const res = await fetch(url, { headers, credentials: 'include' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.json?.message || 'Erro na API');
  return data.result?.data?.json;
}

async function trpcMutation(procedure: string, input: unknown, sessionToken?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (sessionToken) headers['Cookie'] = `divida_local_session=${sessionToken}`;
  const res = await fetch(`${TRPC_URL}/${procedure}`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ json: input }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.json?.message || 'Erro na API');
  return data.result?.data?.json;
}

// ─── Converter devedor da API para o tipo local ───────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function apiToDevedor(d: any): Devedor {
  return {
    id: String(d.id),
    nome: d.nome || '',
    cpfCnpj: d.cpfCnpj || '',
    telefone: d.telefone || '',
    cadastroMunicipal: d.cadastroMunicipal || '',
    anoDivida: d.anoDivida || '',
    valor: parseFloat(d.valorDivida || d.valor || '0'),
    fase: mapFase(d.fase),
    dataNotificacao: d.dataNotificacao || undefined,
    dataFimNotificacao: d.dataFimNotificacao || d.fimNotificacao || undefined,
    dataPagamentoNotificacao: d.dataPagamentoNotificacao || d.dataPagamento || undefined,
    dataEnvioCartorio: d.dataEnvioCartorio || undefined,
    dataPagamentoCartorio: d.dataPagamentoCartorio || undefined,
    parcelamento: d.parcelamento || '',
    refis2025: d.refis2025 || '',
    historicoFases: [],
    criadoEm: d.createdAt || d.criadoEm || new Date().toISOString(),
    atualizadoEm: d.updatedAt || d.atualizadoEm || new Date().toISOString(),
  };
}

function mapFase(fase: string): FaseDevedor {
  const map: Record<string, FaseDevedor> = {
    'Notificado': 'notificado',
    'Refis/Parcelamento': 'parcelamento',
    'Pago': 'pago',
    'Jurídico': 'juridico',
    'Protestado': 'protestado',
    'Pendente': 'pendente',
    'notificado': 'notificado',
    'parcelamento': 'parcelamento',
    'pago': 'pago',
    'juridico': 'juridico',
    'protestado': 'protestado',
    'pendente': 'pendente',
  };
  return map[fase] || 'pendente';
}

function faseToApi(fase: FaseDevedor): string {
  const map: Record<FaseDevedor, string> = {
    notificado: 'Notificado',
    parcelamento: 'Refis/Parcelamento',
    pago: 'Pago',
    juridico: 'Jurídico',
    protestado: 'Protestado',
    pendente: 'Pendente',
  };
  return map[fase] || 'Pendente';
}

// ─── Estado e Reducer ─────────────────────────────────────────────────────────
interface CurrentUser {
  id: number;
  username: string;
  displayName?: string;
  role: 'admin' | 'editor' | 'viewer';
}
interface State {
  devedores: Devedor[];
  loading: boolean;
  syncing: boolean;
  online: boolean;
  busca: string;
  filtroFase: FaseDevedor | 'todos';
  sessionToken: string | null;
  lastSync: Date | null;
  currentUser: CurrentUser | null;
}

type Action =
  | { type: 'SET_DEVEDORES'; payload: Devedor[] }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_SYNCING'; payload: boolean }
  | { type: 'SET_ONLINE'; payload: boolean }
  | { type: 'SET_BUSCA'; payload: string }
  | { type: 'SET_FILTRO_FASE'; payload: FaseDevedor | 'todos' }
  | { type: 'SET_SESSION'; payload: string | null }
  | { type: 'SET_LAST_SYNC'; payload: Date }
  | { type: 'SET_CURRENT_USER'; payload: CurrentUser | null }
  | { type: 'ADD_DEVEDOR'; payload: Devedor }
  | { type: 'UPDATE_DEVEDOR'; payload: Devedor }
  | { type: 'DELETE_DEVEDOR'; payload: string };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'SET_DEVEDORES': return { ...state, devedores: action.payload };
    case 'SET_LOADING': return { ...state, loading: action.payload };
    case 'SET_SYNCING': return { ...state, syncing: action.payload };
    case 'SET_ONLINE': return { ...state, online: action.payload };
    case 'SET_BUSCA': return { ...state, busca: action.payload };
    case 'SET_FILTRO_FASE': return { ...state, filtroFase: action.payload };
    case 'SET_SESSION': return { ...state, sessionToken: action.payload };
    case 'SET_LAST_SYNC': return { ...state, lastSync: action.payload };
    case 'SET_CURRENT_USER': return { ...state, currentUser: action.payload };
    case 'ADD_DEVEDOR': return { ...state, devedores: [action.payload, ...state.devedores] };
    case 'UPDATE_DEVEDOR': return { ...state, devedores: state.devedores.map(d => d.id === action.payload.id ? action.payload : d) };
    case 'DELETE_DEVEDOR': return { ...state, devedores: state.devedores.filter(d => d.id !== action.payload) };
    default: return state;
  }
}

// ─── Context ──────────────────────────────────────────────────────────────────
interface DevedoresContextType {
  devedores: Devedor[];
  devedoresFiltrados: Devedor[];
  loading: boolean;
  syncing: boolean;
  online: boolean;
  lastSync: Date | null;
  busca: string;
  filtroFase: FaseDevedor | 'todos';
  sessionToken: string | null;
  isLoggedIn: boolean;
  currentUser: CurrentUser | null;
  setBusca: (busca: string) => void;
  setFiltroFase: (fase: FaseDevedor | 'todos') => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  sincronizar: () => Promise<void>;
  adicionarDevedor: (devedor: Omit<Devedor, 'id' | 'criadoEm' | 'atualizadoEm' | 'historicoFases'>) => Promise<void>;
  atualizarDevedor: (devedor: Devedor) => Promise<void>;
  mudarFase: (id: string, novaFase: FaseDevedor, observacao?: string) => Promise<void>;
  excluirDevedor: (id: string) => Promise<void>;
  resumoPorFase: () => Record<FaseDevedor, number>;
  valorTotalPorFase: () => Record<FaseDevedor, number>;
}

const DevedoresContext = createContext<DevedoresContextType | null>(null);

export function DevedoresProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    devedores: [],
    loading: true,
    syncing: false,
    online: false,
    busca: '',
    filtroFase: 'todos',
    sessionToken: null,
    lastSync: null,
    currentUser: null,
  });

  const syncTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // ─── Inicialização ──────────────────────────────────────────────────────────
  useEffect(() => {
    inicializar();
    return () => {
      if (syncTimer.current) clearInterval(syncTimer.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sincronizarComServidor = useCallback(async (token?: string, filtroFase?: FaseDevedor | 'todos') => {
    const sessionToken = token ?? stateRef.current.sessionToken ?? undefined;
    const fase = filtroFase ?? stateRef.current.filtroFase;
    try {
      dispatch({ type: 'SET_SYNCING', payload: true });
      const queryInput: Record<string, unknown> = { pageSize: 2000 };
      if (fase !== 'todos') {
        queryInput.fase = faseToApi(fase);
      }
      const result = await trpcQuery('devedores.list', queryInput, sessionToken);
      // O backend retorna { data: [...], total, page, pageSize }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const items: any[] = Array.isArray(result) ? result : (result?.data || result?.items || result?.devedores || []);
      // Atualiza mesmo se vazio (garante que lista limpa após logout)
      const devedores = items.map(apiToDevedor);
      dispatch({ type: 'SET_DEVEDORES', payload: devedores });
      dispatch({ type: 'SET_ONLINE', payload: true });
      dispatch({ type: 'SET_LAST_SYNC', payload: new Date() });
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(devedores));
    } catch (error) {
      console.warn('[Sync] Servidor indisponível, usando cache local:', error);
      dispatch({ type: 'SET_ONLINE', payload: false });
    } finally {
      dispatch({ type: 'SET_SYNCING', payload: false });
    }
  }, []);

  const inicializar = async () => {
    try {
      // Carrega sessão salva
      const savedSession = await AsyncStorage.getItem(SESSION_KEY);
      if (savedSession) {
        dispatch({ type: 'SET_SESSION', payload: savedSession });
      }
      // Carrega usuário atual salvo do cache local (exibe imediatamente)
      const savedUser = await AsyncStorage.getItem('@divida_ativa:current_user');
      if (savedUser) {
        try {
          dispatch({ type: 'SET_CURRENT_USER', payload: JSON.parse(savedUser) });
        } catch { /* ignora */ }
      }
      // No web: verifica a sessão ativa via cookie para garantir role atualizado
      // Isso resolve o caso em que o cookie existe mas o AsyncStorage não tem o usuário
      if (Platform.OS === 'web') {
        try {
          const meRes = await fetch(`${TRPC_URL}/localAuth.me`, { credentials: 'include' });
          const meData = await meRes.json();
          const me = meData?.result?.data?.json;
          if (me && me.id) {
            // Atualiza o currentUser com dados frescos do servidor (inclui role correto)
            dispatch({ type: 'SET_CURRENT_USER', payload: me as CurrentUser });
            await AsyncStorage.setItem('@divida_ativa:current_user', JSON.stringify(me));
          }
        } catch { /* servidor indisponível, usa cache */ }
      }
      // Tenta carregar cache local primeiro (para exibir imediatamente)
      const cached = await AsyncStorage.getItem(STORAGE_KEY);
      if (cached && savedSession) {
        dispatch({ type: 'SET_DEVEDORES', payload: JSON.parse(cached) });
      }
      // Tenta sincronizar com o servidor (só se tiver sessão ou no web com cookie)
      if (savedSession || Platform.OS === 'web') {
        await sincronizarComServidor(savedSession || undefined);
      }
      // Configura sincronização periódica
      if (savedSession || Platform.OS === 'web') {
        syncTimer.current = setInterval(() => {
          sincronizarComServidor().catch(() => {});
        }, SYNC_INTERVAL);
      }
    } catch (error) {
      console.warn('[Sync] Erro na inicialização:', error);
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  // ─── Login / Logout ─────────────────────────────────────────────────────────
  const login = useCallback(async (username: string, password: string) => {
    // No web, o cookie é gerenciado automaticamente pelo navegador
    if (Platform.OS === 'web') {
      const userData = await trpcMutation('localAuth.login', { username, password });
      if (userData) {
        dispatch({ type: 'SET_CURRENT_USER', payload: userData as CurrentUser });
        await AsyncStorage.setItem('@divida_ativa:current_user', JSON.stringify(userData));
      }
      await sincronizarComServidor();
      return;
    }
    // No mobile, precisamos extrair o token manualmente
    const res = await fetch(`${TRPC_URL}/localAuth.login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ json: { username, password } }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = errData?.error?.json?.message || 'Credenciais inválidas';
      throw new Error(msg);
    }
    const data = await res.json();
    const userData = data?.result?.data?.json;
    const setCookie = res.headers.get('set-cookie') || '';
    const match = setCookie.match(/divida_local_session=([^;]+)/);
    const token = match ? match[1] : null;
    if (token) {
      dispatch({ type: 'SET_SESSION', payload: token });
      await AsyncStorage.setItem(SESSION_KEY, token);
    }
    if (userData) {
      dispatch({ type: 'SET_CURRENT_USER', payload: userData as CurrentUser });
      await AsyncStorage.setItem('@divida_ativa:current_user', JSON.stringify(userData));
    }
    await sincronizarComServidor(token || undefined);
  }, [sincronizarComServidor]);

  const logout = useCallback(async () => {
    try {
      await trpcMutation('localAuth.logout', {}, stateRef.current.sessionToken || undefined);
    } catch {
      // ignora erros de logout
    }
    dispatch({ type: 'SET_SESSION', payload: null });
    dispatch({ type: 'SET_CURRENT_USER', payload: null });
    dispatch({ type: 'SET_DEVEDORES', payload: [] });
    await AsyncStorage.removeItem(SESSION_KEY);
    await AsyncStorage.removeItem('@divida_ativa:current_user');
    await AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  const sincronizar = useCallback(async () => {
    await sincronizarComServidor(stateRef.current.sessionToken || undefined);
  }, [sincronizarComServidor]);

  // ─── CRUD ───────────────────────────────────────────────────────────────────
  const adicionarDevedor = useCallback(async (
    dados: Omit<Devedor, 'id' | 'criadoEm' | 'atualizadoEm' | 'historicoFases'>
  ) => {
    const { sessionToken, online, devedores } = stateRef.current;
    if (online) {
      try {
        await trpcMutation('devedores.create', {
          nome: dados.nome,
          cpfCnpj: dados.cpfCnpj,
          telefone: dados.telefone,
          cadastroMunicipal: dados.cadastroMunicipal,
          anoDivida: dados.anoDivida,
          valorDivida: dados.valor,
          fase: faseToApi(dados.fase),
          dataNotificacao: dados.dataNotificacao,
          dataFimNotificacao: dados.dataFimNotificacao,
          dataPagamentoNotificacao: dados.dataPagamentoNotificacao,
          dataEnvioCartorio: dados.dataEnvioCartorio,
          dataPagamentoCartorio: dados.dataPagamentoCartorio,
          parcelamento: dados.parcelamento,
          refis2025: dados.refis2025,
        }, sessionToken || undefined);
        await sincronizarComServidor(sessionToken || undefined);
        return;
      } catch (error) {
        console.warn('[CRUD] Erro ao criar no servidor, salvando localmente:', error);
      }
    }
    // Fallback local
    const now = new Date().toISOString();
    const novoDevedor: Devedor = {
      ...dados,
      id: `local-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      historicoFases: [{ fase: dados.fase, data: now, observacao: 'Cadastro inicial' }],
      criadoEm: now,
      atualizadoEm: now,
    };
    dispatch({ type: 'ADD_DEVEDOR', payload: novoDevedor });
    const novos = [novoDevedor, ...devedores];
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(novos));
  }, [sincronizarComServidor]);

  const atualizarDevedor = useCallback(async (devedor: Devedor) => {
    const { sessionToken, online, devedores } = stateRef.current;
    if (online && !devedor.id.startsWith('local-')) {
      try {
        await trpcMutation('devedores.update', {
          id: parseInt(devedor.id),
          nome: devedor.nome,
          cpfCnpj: devedor.cpfCnpj,
          telefone: devedor.telefone,
          cadastroMunicipal: devedor.cadastroMunicipal,
          anoDivida: devedor.anoDivida,
          valorDivida: devedor.valor,
          fase: faseToApi(devedor.fase),
          dataNotificacao: devedor.dataNotificacao,
          dataFimNotificacao: devedor.dataFimNotificacao,
          dataPagamentoNotificacao: devedor.dataPagamentoNotificacao,
          dataEnvioCartorio: devedor.dataEnvioCartorio,
          dataPagamentoCartorio: devedor.dataPagamentoCartorio,
          parcelamento: devedor.parcelamento,
          refis2025: devedor.refis2025,
        }, sessionToken || undefined);
        await sincronizarComServidor(sessionToken || undefined);
        return;
      } catch (error) {
        console.warn('[CRUD] Erro ao atualizar no servidor:', error);
      }
    }
    const atualizado = { ...devedor, atualizadoEm: new Date().toISOString() };
    dispatch({ type: 'UPDATE_DEVEDOR', payload: atualizado });
    const novos = devedores.map(d => d.id === atualizado.id ? atualizado : d);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(novos));
  }, [sincronizarComServidor]);

  const mudarFase = useCallback(async (id: string, novaFase: FaseDevedor, observacao?: string) => {
    const { sessionToken, online, devedores } = stateRef.current;
    if (online && !id.startsWith('local-')) {
      try {
        await trpcMutation('devedores.mudarFase', {
          id: parseInt(id),
          novaFase: faseToApi(novaFase),
          observacao,
        }, sessionToken || undefined);
        await sincronizarComServidor(sessionToken || undefined);
        return;
      } catch (error) {
        console.warn('[CRUD] Erro ao mudar fase no servidor:', error);
      }
    }
    const devedor = devedores.find(d => d.id === id);
    if (!devedor) return;
    const now = new Date().toISOString();
    const novoHistorico: HistoricoFase = { fase: novaFase, data: now, observacao };
    const atualizado: Devedor = {
      ...devedor,
      fase: novaFase,
      historicoFases: [...devedor.historicoFases, novoHistorico],
      atualizadoEm: now,
    };
    dispatch({ type: 'UPDATE_DEVEDOR', payload: atualizado });
    const novos = devedores.map(d => d.id === id ? atualizado : d);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(novos));
  }, [sincronizarComServidor]);

  const excluirDevedor = useCallback(async (id: string) => {
    const { sessionToken, online, devedores } = stateRef.current;
    if (online && !id.startsWith('local-')) {
      try {
        await trpcMutation('devedores.delete', { id: parseInt(id) }, sessionToken || undefined);
        await sincronizarComServidor(sessionToken || undefined);
        return;
      } catch (error) {
        console.warn('[CRUD] Erro ao excluir no servidor:', error);
      }
    }
    dispatch({ type: 'DELETE_DEVEDOR', payload: id });
    const novos = devedores.filter(d => d.id !== id);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(novos));
  }, [sincronizarComServidor]);

  // ─── Filtros e Resumos ──────────────────────────────────────────────────────
  const setBusca = useCallback((busca: string) => {
    dispatch({ type: 'SET_BUSCA', payload: busca });
  }, []);

  const setFiltroFase = useCallback((fase: FaseDevedor | 'todos') => {
    console.error('[setFiltroFase] CHAMADO COM FASE:', fase);
    dispatch({ type: 'SET_FILTRO_FASE', payload: fase });
    // Sincronizar com o novo filtro
    console.error('[setFiltroFase] CHAMANDO sincronizarComServidor COM FASE:', fase);
    sincronizarComServidor(stateRef.current.sessionToken || undefined, fase);
  }, [sincronizarComServidor]);

  const devedoresFiltrados = React.useMemo(() => {
    let lista = state.devedores;
    if (state.filtroFase !== 'todos') {
      lista = lista.filter(d => d.fase === state.filtroFase);
    }
    if (state.busca.trim()) {
      const termo = state.busca.toLowerCase().trim();
      lista = lista.filter(d =>
        d.nome.toLowerCase().includes(termo) ||
        d.cpfCnpj.includes(termo) ||
        (d.cadastroMunicipal || '').toLowerCase().includes(termo)
      );
    }
    return lista;
  }, [state.devedores, state.filtroFase, state.busca]);

  const resumoPorFase = useCallback((): Record<FaseDevedor, number> => {
    const resumo: Record<FaseDevedor, number> = {
      pendente: 0, notificado: 0, parcelamento: 0,
      pago: 0, juridico: 0, protestado: 0,
    };
    stateRef.current.devedores.forEach(d => { resumo[d.fase]++; });
    return resumo;
  }, []);

  const valorTotalPorFase = useCallback((): Record<FaseDevedor, number> => {
    const totais: Record<FaseDevedor, number> = {
      pendente: 0, notificado: 0, parcelamento: 0,
      pago: 0, juridico: 0, protestado: 0,
    };
    stateRef.current.devedores.forEach(d => { totais[d.fase] += d.valor; });
    return totais;
  }, []);

  return (
    <DevedoresContext.Provider value={{
      devedores: state.devedores,
      devedoresFiltrados,
      loading: state.loading,
      syncing: state.syncing,
      online: state.online,
      lastSync: state.lastSync,
      busca: state.busca,
      filtroFase: state.filtroFase,
      sessionToken: state.sessionToken,
      isLoggedIn: !!state.sessionToken || (Platform.OS === 'web'),
      currentUser: state.currentUser,
      setBusca,
      setFiltroFase,
      login,
      logout,
      sincronizar,
      adicionarDevedor,
      atualizarDevedor,
      mudarFase,
      excluirDevedor,
      resumoPorFase,
      valorTotalPorFase,
    }}>
      {children}
    </DevedoresContext.Provider>
  );
}

export function useDevedores() {
  const ctx = useContext(DevedoresContext);
  if (!ctx) throw new Error('useDevedores must be used within DevedoresProvider');
  return ctx;
}

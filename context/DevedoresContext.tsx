import React, { createContext, useContext, useEffect, useReducer, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Devedor, FaseDevedor, HistoricoFase } from '@/types/divida';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const dadosIniciais = require('@/assets/data/devedores_iniciais.json') as unknown as Devedor[];

const STORAGE_KEY = '@divida_ativa:devedores';
const INITIALIZED_KEY = '@divida_ativa:initialized';

interface State {
  devedores: Devedor[];
  loading: boolean;
  busca: string;
  filtroFase: FaseDevedor | 'todos';
}

type Action =
  | { type: 'SET_DEVEDORES'; payload: Devedor[] }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_BUSCA'; payload: string }
  | { type: 'SET_FILTRO_FASE'; payload: FaseDevedor | 'todos' }
  | { type: 'ADD_DEVEDOR'; payload: Devedor }
  | { type: 'UPDATE_DEVEDOR'; payload: Devedor }
  | { type: 'DELETE_DEVEDOR'; payload: string };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'SET_DEVEDORES':
      return { ...state, devedores: action.payload };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_BUSCA':
      return { ...state, busca: action.payload };
    case 'SET_FILTRO_FASE':
      return { ...state, filtroFase: action.payload };
    case 'ADD_DEVEDOR':
      return { ...state, devedores: [action.payload, ...state.devedores] };
    case 'UPDATE_DEVEDOR':
      return {
        ...state,
        devedores: state.devedores.map(d =>
          d.id === action.payload.id ? action.payload : d
        ),
      };
    case 'DELETE_DEVEDOR':
      return {
        ...state,
        devedores: state.devedores.filter(d => d.id !== action.payload),
      };
    default:
      return state;
  }
}

interface DevedoresContextType {
  devedores: Devedor[];
  devedoresFiltrados: Devedor[];
  loading: boolean;
  busca: string;
  filtroFase: FaseDevedor | 'todos';
  setBusca: (busca: string) => void;
  setFiltroFase: (fase: FaseDevedor | 'todos') => void;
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
    busca: '',
    filtroFase: 'todos',
  });

  useEffect(() => {
    carregarDados();
  }, []);

  const carregarDados = async () => {
    try {
      const initialized = await AsyncStorage.getItem(INITIALIZED_KEY);
      if (!initialized) {
        // Primeira vez: carrega dados da planilha
        const devedores = dadosIniciais;
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(devedores));
        await AsyncStorage.setItem(INITIALIZED_KEY, 'true');
        dispatch({ type: 'SET_DEVEDORES', payload: devedores });
      } else {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          dispatch({ type: 'SET_DEVEDORES', payload: JSON.parse(stored) });
        }
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  const salvarDados = async (devedores: Devedor[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(devedores));
    } catch (error) {
      console.error('Erro ao salvar dados:', error);
    }
  };

  const setBusca = useCallback((busca: string) => {
    dispatch({ type: 'SET_BUSCA', payload: busca });
  }, []);

  const setFiltroFase = useCallback((fase: FaseDevedor | 'todos') => {
    dispatch({ type: 'SET_FILTRO_FASE', payload: fase });
  }, []);

  const adicionarDevedor = useCallback(async (
    dados: Omit<Devedor, 'id' | 'criadoEm' | 'atualizadoEm' | 'historicoFases'>
  ) => {
    const now = new Date().toISOString();
    const novoDevedor: Devedor = {
      ...dados,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      historicoFases: [{ fase: dados.fase, data: now, observacao: 'Cadastro inicial' }],
      criadoEm: now,
      atualizadoEm: now,
    };
    dispatch({ type: 'ADD_DEVEDOR', payload: novoDevedor });
    const novosDevedores = [novoDevedor, ...state.devedores];
    await salvarDados(novosDevedores);
  }, [state.devedores]);

  const atualizarDevedor = useCallback(async (devedor: Devedor) => {
    const atualizado = { ...devedor, atualizadoEm: new Date().toISOString() };
    dispatch({ type: 'UPDATE_DEVEDOR', payload: atualizado });
    const novosDevedores = state.devedores.map(d =>
      d.id === atualizado.id ? atualizado : d
    );
    await salvarDados(novosDevedores);
  }, [state.devedores]);

  const mudarFase = useCallback(async (id: string, novaFase: FaseDevedor, observacao?: string) => {
    const devedor = state.devedores.find(d => d.id === id);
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
    const novosDevedores = state.devedores.map(d =>
      d.id === id ? atualizado : d
    );
    await salvarDados(novosDevedores);
  }, [state.devedores]);

  const excluirDevedor = useCallback(async (id: string) => {
    dispatch({ type: 'DELETE_DEVEDOR', payload: id });
    const novosDevedores = state.devedores.filter(d => d.id !== id);
    await salvarDados(novosDevedores);
  }, [state.devedores]);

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
    state.devedores.forEach(d => { resumo[d.fase]++; });
    return resumo;
  }, [state.devedores]);

  const valorTotalPorFase = useCallback((): Record<FaseDevedor, number> => {
    const totais: Record<FaseDevedor, number> = {
      pendente: 0, notificado: 0, parcelamento: 0,
      pago: 0, juridico: 0, protestado: 0,
    };
    state.devedores.forEach(d => { totais[d.fase] += d.valor; });
    return totais;
  }, [state.devedores]);

  return (
    <DevedoresContext.Provider value={{
      devedores: state.devedores,
      devedoresFiltrados,
      loading: state.loading,
      busca: state.busca,
      filtroFase: state.filtroFase,
      setBusca,
      setFiltroFase,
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

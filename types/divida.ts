export type FaseDevedor =
  | 'pendente'
  | 'notificado'
  | 'parcelamento'
  | 'pago'
  | 'juridico'
  | 'protestado';

export interface HistoricoFase {
  fase: FaseDevedor;
  data: string; // ISO 8601
  observacao?: string;
}

export interface Devedor {
  id: string;
  nome: string;
  cpfCnpj: string;
  valor: number; // em centavos
  valorPago?: number; // em centavos
  juros?: number; // em centavos
  multas?: number; // em centavos
  telefone?: string;
  anoDivida?: string;
  cadastroMunicipal?: string;
  parcelamento?: string;
  refis2025?: string;
  dataNotificacao?: string;
  dataFimNotificacao?: string;
  dataPagamentoNotificacao?: string;
  dataEnvioCartorio?: string;
  dataPagamentoCartorio?: string;
  fase: FaseDevedor;
  historicoFases: HistoricoFase[];
  criadoEm: string;
  atualizadoEm: string;
}

export interface ResumoFases {
  pendente: number;
  notificado: number;
  parcelamento: number;
  pago: number;
  juridico: number;
  protestado: number;
}

export const FASES_CONFIG: Record<FaseDevedor, {
  label: string;
  color: string;
  darkColor: string;
  icon: string;
  ordem: number;
}> = {
  pendente: {
    label: 'Pendente',
    color: '#6B7280',
    darkColor: '#9CA3AF',
    icon: 'clock',
    ordem: 0,
  },
  notificado: {
    label: 'Notificado',
    color: '#C27803',
    darkColor: '#FACA15',
    icon: 'bell.fill',
    ordem: 1,
  },
  parcelamento: {
    label: 'Refis/Parcelamento',
    color: '#1A56DB',
    darkColor: '#3F83F8',
    icon: 'doc.text.fill',
    ordem: 2,
  },
  pago: {
    label: 'Pago',
    color: '#057A55',
    darkColor: '#31C48D',
    icon: 'checkmark.circle.fill',
    ordem: 3,
  },
  juridico: {
    label: 'Jurídico',
    color: '#D03801',
    darkColor: '#FF8A4C',
    icon: 'briefcase.fill',
    ordem: 4,
  },
  protestado: {
    label: 'Protestado',
    color: '#E02424',
    darkColor: '#F98080',
    icon: 'exclamationmark.triangle.fill',
    ordem: 5,
  },
};

export function detectarFaseAutomatica(devedor: Partial<Devedor>): FaseDevedor {
  // Se tem data de pagamento do cartório → pago (via cartório)
  if (devedor.dataPagamentoCartorio) return 'pago';
  // Se tem data de pagamento da notificação → pago
  if (devedor.dataPagamentoNotificacao) return 'pago';
  // Se tem data de envio para cartório → protestado
  if (devedor.dataEnvioCartorio) return 'protestado';
  // Se tem parcelamento ou refis → parcelamento
  if (devedor.parcelamento && devedor.parcelamento.trim() !== '') return 'parcelamento';
  if (devedor.refis2025 && devedor.refis2025.trim() !== '') return 'parcelamento';
  // Se tem data de notificação → notificado
  if (devedor.dataNotificacao) return 'notificado';
  // Padrão → pendente
  return 'pendente';
}

export function formatarValor(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function parsearValor(valorStr: string): number {
  // "1.885,35" → 188535
  const limpo = valorStr.replace(/\./g, '').replace(',', '.');
  return Math.round(parseFloat(limpo) * 100);
}

export function formatarCpfCnpj(doc: string): string {
  const nums = doc.replace(/\D/g, '');
  if (nums.length === 11) {
    return nums.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  if (nums.length === 14) {
    return nums.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  return doc;
}

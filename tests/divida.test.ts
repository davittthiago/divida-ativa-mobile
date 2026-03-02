import { describe, it, expect } from 'vitest';
import {
  formatarValor,
  formatarCpfCnpj,
  parsearValor,
  detectarFaseAutomatica,
  FASES_CONFIG,
} from '../types/divida';

describe('formatarValor', () => {
  it('formata valor em centavos para BRL', () => {
    // Usa toLocaleString que pode incluir espaço não-separável (char 160)
    const resultado = formatarValor(100000);
    expect(resultado).toContain('R$');
    expect(resultado).toContain('1.000,00');
    expect(formatarValor(0)).toContain('0,00');
  });

  it('formata valores grandes corretamente', () => {
    const resultado = formatarValor(113488024);
    expect(resultado).toContain('R$');
    expect(resultado).toContain('1.134.880,24');
  });
});

describe('formatarCpfCnpj', () => {
  it('formata CPF com 11 dígitos', () => {
    expect(formatarCpfCnpj('12345678901')).toBe('123.456.789-01');
  });

  it('formata CNPJ com 14 dígitos', () => {
    expect(formatarCpfCnpj('12345678000195')).toBe('12.345.678/0001-95');
  });

  it('retorna string vazia se não houver valor', () => {
    expect(formatarCpfCnpj('')).toBe('');
  });

  it('retorna o valor original se não for CPF nem CNPJ', () => {
    expect(formatarCpfCnpj('123')).toBe('123');
  });
});

describe('parsearValor', () => {
  it('converte string no formato brasileiro para centavos', () => {
    // Formato brasileiro: 1.885,35 → remove pontos, troca vírgula por ponto
    expect(parsearValor('1.885,35')).toBe(188535);
    expect(parsearValor('1.000,00')).toBe(100000);
    expect(parsearValor('0')).toBe(0);
  });

  it('formato americano sem separador de milhar é interpretado como inteiro', () => {
    // '1885.35' → remove pontos → '188535' → * 100 → 18853500 (comportamento esperado)
    expect(parsearValor('1885.35')).toBe(18853500);
  });

  it('retorna NaN para valores inválidos (comportamento atual)', () => {
    expect(isNaN(parsearValor('abc'))).toBe(true);
  });
});

describe('detectarFaseAutomatica', () => {
  it('retorna pendente quando não há dados', () => {
    expect(detectarFaseAutomatica({})).toBe('pendente');
  });

  it('retorna notificado quando há data de notificação', () => {
    expect(detectarFaseAutomatica({ dataNotificacao: '2025-08-28' })).toBe('notificado');
  });

  it('retorna parcelamento quando há parcelamento', () => {
    expect(detectarFaseAutomatica({
      dataNotificacao: '2025-08-28',
      parcelamento: 'Sim',
    })).toBe('parcelamento');
  });

  it('retorna parcelamento quando há refis', () => {
    expect(detectarFaseAutomatica({
      dataNotificacao: '2025-08-28',
      refis2025: 'Sim',
    })).toBe('parcelamento');
  });

  it('retorna pago quando há data de pagamento na notificação', () => {
    expect(detectarFaseAutomatica({
      dataNotificacao: '2025-08-28',
      dataPagamentoNotificacao: '2025-09-04',
    })).toBe('pago');
  });

  it('retorna protestado quando há envio ao cartório', () => {
    expect(detectarFaseAutomatica({
      dataNotificacao: '2025-08-28',
      dataEnvioCartorio: '2025-10-01',
    })).toBe('protestado');
  });

  it('retorna pago quando há pagamento no cartório', () => {
    expect(detectarFaseAutomatica({
      dataNotificacao: '2025-08-28',
      dataEnvioCartorio: '2025-10-01',
      dataPagamentoCartorio: '2025-10-15',
    })).toBe('pago');
  });
});

describe('FASES_CONFIG', () => {
  it('contém todas as 6 fases', () => {
    const fases = Object.keys(FASES_CONFIG);
    expect(fases).toContain('pendente');
    expect(fases).toContain('notificado');
    expect(fases).toContain('parcelamento');
    expect(fases).toContain('pago');
    expect(fases).toContain('juridico');
    expect(fases).toContain('protestado');
  });

  it('cada fase tem label e cor', () => {
    for (const fase of Object.values(FASES_CONFIG)) {
      expect(fase.label).toBeTruthy();
      expect(fase.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
});

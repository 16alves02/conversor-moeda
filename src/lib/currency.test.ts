import { describe, expect, it } from 'vitest';
import {
  buildChartGeometry,
  convert,
  formatCurrency,
  formatPercent,
  formatRate,
  formatSourceDate,
  historyRange,
  historyStats,
  parseAmountInput,
  parseHistoryResponse,
  parseLatestResponse,
  swapCurrencies,
  unitRate,
  type RatesPerEur,
} from './currency';
import { API_BASE, historyUrl, latestUrl } from './api';

// Taxas de exemplo (por 1 EUR), só para testes - não são dados reais.
const RATES: RatesPerEur = {
  USD: 1.1,
  GBP: 0.85,
  JPY: 160,
  BRL: 6,
};

describe('convert', () => {
  it('converte de EUR para outra moeda multiplicando pela taxa', () => {
    expect(convert(100, 'EUR', 'USD', RATES)).toBeCloseTo(110);
  });

  it('converte para EUR dividindo pela taxa', () => {
    expect(convert(110, 'USD', 'EUR', RATES)).toBeCloseTo(100);
  });

  it('converte entre moedas que não são EUR por cruzamento via EUR', () => {
    // 110 USD = 100 EUR = 85 GBP
    expect(convert(110, 'USD', 'GBP', RATES)).toBeCloseTo(85);
  });

  it('devolve o mesmo montante quando origem e destino são iguais', () => {
    expect(convert(42.5, 'USD', 'USD', RATES)).toBeCloseTo(42.5);
    expect(convert(42.5, 'EUR', 'EUR', RATES)).toBeCloseTo(42.5);
  });

  it('aceita montante zero', () => {
    expect(convert(0, 'EUR', 'USD', RATES)).toBe(0);
  });

  it('devolve null para montante negativo ou não finito', () => {
    expect(convert(-1, 'EUR', 'USD', RATES)).toBeNull();
    expect(convert(Number.NaN, 'EUR', 'USD', RATES)).toBeNull();
    expect(convert(Number.POSITIVE_INFINITY, 'EUR', 'USD', RATES)).toBeNull();
  });

  it('devolve null quando a taxa está em falta, sem inventar valores', () => {
    expect(convert(100, 'EUR', 'CHF', RATES)).toBeNull();
    expect(convert(100, 'CHF', 'EUR', RATES)).toBeNull();
  });
});

describe('unitRate', () => {
  it('dá a taxa unitária a partir de EUR', () => {
    expect(unitRate('EUR', 'JPY', RATES)).toBe(160);
  });

  it('dá a taxa inversa para EUR', () => {
    expect(unitRate('JPY', 'EUR', RATES)).toBeCloseTo(1 / 160);
  });

  it('é consistente com a conversão de 1 unidade', () => {
    const rate = unitRate('GBP', 'BRL', RATES);
    expect(rate).not.toBeNull();
    expect(convert(1, 'GBP', 'BRL', RATES)).toBeCloseTo(rate as number);
  });
});

describe('swapCurrencies (inversão)', () => {
  it('troca origem e destino', () => {
    expect(swapCurrencies('EUR', 'USD')).toEqual({ from: 'USD', to: 'EUR' });
  });

  it('inverter duas vezes volta ao par original', () => {
    const once = swapCurrencies('GBP', 'JPY');
    expect(swapCurrencies(once.from, once.to)).toEqual({
      from: 'GBP',
      to: 'JPY',
    });
  });

  it('converter e inverter com o resultado volta ao montante inicial', () => {
    const converted = convert(250, 'EUR', 'GBP', RATES);
    expect(converted).not.toBeNull();
    const back = convert(converted as number, 'GBP', 'EUR', RATES);
    expect(back).toBeCloseTo(250);
  });
});

describe('parseAmountInput', () => {
  it('aceita inteiro simples', () => {
    expect(parseAmountInput('100')).toBe(100);
  });

  it('aceita vírgula decimal (pt-PT)', () => {
    expect(parseAmountInput('12,5')).toBe(12.5);
  });

  it('aceita milhares com ponto e decimal com vírgula (pt-PT)', () => {
    expect(parseAmountInput('1.234,56')).toBe(1234.56);
    expect(parseAmountInput('1.234.567,89')).toBe(1234567.89);
  });

  it('aceita ponto decimal e espaços', () => {
    expect(parseAmountInput('12.5')).toBe(12.5);
    expect(parseAmountInput(' 1 000 ')).toBe(1000);
  });

  it('rejeita texto vazio, letras e negativos', () => {
    expect(parseAmountInput('')).toBeNull();
    expect(parseAmountInput('abc')).toBeNull();
    expect(parseAmountInput('-10')).toBeNull();
    expect(parseAmountInput('10€')).toBeNull();
    expect(parseAmountInput('1,2,3')).toBeNull();
  });
});

describe('formatação pt-PT', () => {
  it('formata euros com vírgula decimal e símbolo depois do valor', () => {
    const formatted = formatCurrency(1234.56, 'EUR');
    expect(formatted).toContain('234,56');
    expect(formatted).toContain('€');
    // Em pt-PT o símbolo vem depois do montante.
    expect(formatted.trimEnd().endsWith('€')).toBe(true);
  });

  it('formata ienes sem casas decimais', () => {
    const formatted = formatCurrency(16000, 'JPY');
    expect(formatted).not.toContain(',00');
  });

  it('formata taxas com vírgula decimal', () => {
    expect(formatRate(1.0704)).toBe('1,0704');
  });

  it('formata percentagens com duas casas decimais', () => {
    expect(formatPercent(2.602366)).toBe('2,60');
    expect(formatPercent(0)).toBe('0,00');
  });

  it('formata a data da fonte por extenso', () => {
    expect(formatSourceDate('2026-12-18')).toBe('18 de dezembro de 2026');
  });

  it('devolve a data original se não for uma data ISO válida', () => {
    expect(formatSourceDate('ontem')).toBe('ontem');
  });
});

describe('parseLatestResponse', () => {
  it('aceita a forma real da API Frankfurter', () => {
    const parsed = parseLatestResponse({
      amount: 1.0,
      base: 'EUR',
      date: '2026-12-18',
      rates: { USD: 1.0704, GBP: 0.83648 },
    });
    expect(parsed.base).toBe('EUR');
    expect(parsed.date).toBe('2026-12-18');
    expect(parsed.rates.USD).toBe(1.0704);
  });

  it('descarta taxas inválidas mas mantém as válidas', () => {
    const parsed = parseLatestResponse({
      base: 'EUR',
      date: '2026-12-18',
      rates: { USD: 1.07, GBP: -1, CHF: '0.93', JPY: 0 },
    });
    expect(parsed.rates).toEqual({ USD: 1.07 });
  });

  it('lança erro para respostas malformadas', () => {
    expect(() => parseLatestResponse(null)).toThrow();
    expect(() => parseLatestResponse({})).toThrow();
    expect(() =>
      parseLatestResponse({ base: 'EUR', date: '18/12/2026', rates: { USD: 1 } }),
    ).toThrow();
    expect(() =>
      parseLatestResponse({ base: 'EUR', date: '2026-12-18', rates: {} }),
    ).toThrow();
  });
});

describe('parseHistoryResponse', () => {
  const payload = {
    amount: 1.0,
    base: 'EUR',
    start_date: '2026-11-18',
    end_date: '2026-12-18',
    rates: {
      '2026-12-18': { USD: 1.0704 },
      '2026-11-18': { USD: 1.0968 },
      '2026-11-19': { USD: 1.0992 },
      '2026-11-21': { GBP: 0.85 },
      'data-ma': { USD: 9 },
      '2026-11-20': { USD: 'inválido' },
    },
  };

  it('devolve a série ordenada por data, só com dias válidos', () => {
    expect(parseHistoryResponse(payload, 'USD')).toEqual([
      { date: '2026-11-18', rate: 1.0968 },
      { date: '2026-11-19', rate: 1.0992 },
      { date: '2026-12-18', rate: 1.0704 },
    ]);
  });

  it('lança erro se não houver mapa de taxas', () => {
    expect(() => parseHistoryResponse(null, 'USD')).toThrow();
    expect(() => parseHistoryResponse({ base: 'EUR' }, 'USD')).toThrow();
  });

  it('devolve série vazia quando a moeda não aparece', () => {
    expect(parseHistoryResponse(payload, 'CHF')).toEqual([]);
  });
});

describe('historyRange e URLs', () => {
  it('calcula 30 dias incluindo o dia final', () => {
    const range = historyRange(new Date(Date.UTC(2026, 11, 19)), 30);
    expect(range).toEqual({ start: '2026-11-20', end: '2026-12-19' });
  });

  it('atravessa meses e anos corretamente', () => {
    const range = historyRange(new Date(Date.UTC(2027, 0, 10)), 30);
    expect(range).toEqual({ start: '2026-12-12', end: '2027-01-10' });
  });

  it('constrói os URLs Frankfurter esperados', () => {
    expect(latestUrl()).toBe(
      'https://api.frankfurter.dev/v1/latest?base=EUR',
    );
    expect(historyUrl('EUR', 'USD', new Date(Date.UTC(2026, 11, 19)))).toBe(
      'https://api.frankfurter.dev/v1/2026-11-20..2026-12-19?base=EUR&symbols=USD',
    );
  });

  // Regressão: api.frankfurter.app responde 301 sem cabeçalhos CORS e o
  // browser bloqueia o fetch. Nunca voltar ao domínio .app nem aos
  // parâmetros antigos from/to.
  it('nunca usa o domínio antigo api.frankfurter.app (301 sem CORS)', () => {
    expect(API_BASE).toBe('https://api.frankfurter.dev/v1');
    for (const url of [
      latestUrl(),
      historyUrl('USD', 'GBP', new Date(Date.UTC(2026, 11, 19))),
    ]) {
      expect(url.startsWith('https://api.frankfurter.dev/v1/')).toBe(true);
      expect(url).not.toContain('frankfurter.app');
      expect(url).not.toContain('from=');
      expect(url).not.toContain('&to=');
    }
    expect(latestUrl()).toContain('base=EUR');
    expect(
      historyUrl('USD', 'GBP', new Date(Date.UTC(2026, 11, 19))),
    ).toContain('base=USD&symbols=GBP');
  });
});

describe('historyStats', () => {
  it('calcula mínimo, máximo e variação percentual', () => {
    const stats = historyStats([
      { date: '2026-11-18', rate: 1.0 },
      { date: '2026-11-19', rate: 1.1 },
      { date: '2026-12-18', rate: 0.99 },
    ]);
    expect(stats?.min.rate).toBe(0.99);
    expect(stats?.max.rate).toBe(1.1);
    expect(stats?.changePercent).toBeCloseTo(-1);
  });

  it('devolve null para série vazia', () => {
    expect(historyStats([])).toBeNull();
  });
});

describe('buildChartGeometry', () => {
  it('mapeia a série para coordenadas dentro da área do gráfico', () => {
    const geometry = buildChartGeometry(
      [
        { date: '2026-12-16', rate: 1.0 },
        { date: '2026-12-17', rate: 1.1 },
        { date: '2026-12-18', rate: 1.05 },
      ],
      600,
      200,
      16,
    );
    expect(geometry).not.toBeNull();
    const coords = geometry?.coords ?? [];
    expect(coords).toHaveLength(3);
    expect(coords[0]?.x).toBe(16);
    expect(coords[2]?.x).toBe(584);
    // Taxa mais alta fica mais acima (y menor).
    expect(coords[1]?.y).toBeLessThan(coords[0]?.y as number);
    for (const coord of coords) {
      expect(coord.y).toBeGreaterThanOrEqual(16);
      expect(coord.y).toBeLessThanOrEqual(184);
    }
    expect(geometry?.minRate).toBe(1.0);
    expect(geometry?.maxRate).toBe(1.1);
  });

  it('centra uma série plana sem dividir por zero', () => {
    const geometry = buildChartGeometry(
      [
        { date: '2026-12-17', rate: 1 },
        { date: '2026-12-18', rate: 1 },
      ],
      600,
      200,
      16,
    );
    expect(geometry?.coords[0]?.y).toBeCloseTo(100);
    expect(geometry?.coords[1]?.y).toBeCloseTo(100);
  });

  it('devolve null para série vazia', () => {
    expect(buildChartGeometry([], 600, 200, 16)).toBeNull();
  });
});

/**
 * Lógica pura do conversor de moeda.
 *
 * Nada aqui faz pedidos de rede nem toca no DOM: conversão, inversão,
 * formatação pt-PT, parsing das respostas Frankfurter e geometria do
 * gráfico são funções determinísticas, testáveis isoladamente.
 *
 * Modelo de taxas: todas as taxas guardadas são "por 1 EUR"
 * (base EUR, como devolve a API Frankfurter com `base=EUR`).
 * EUR tem taxa implícita 1 e não vem no mapa `rates` da API.
 */

export interface CurrencyInfo {
  /** Código ISO 4217, ex.: "EUR". */
  code: string;
  /** Nome em português europeu. */
  name: string;
}

/** Moedas suportadas (subconjunto das taxas de referência do BCE). */
export const CURRENCIES: readonly CurrencyInfo[] = [
  { code: 'EUR', name: 'Euro' },
  { code: 'USD', name: 'Dólar dos Estados Unidos' },
  { code: 'GBP', name: 'Libra esterlina' },
  { code: 'CHF', name: 'Franco suíço' },
  { code: 'JPY', name: 'Iene japonês' },
  { code: 'BRL', name: 'Real brasileiro' },
  { code: 'CAD', name: 'Dólar canadiano' },
  { code: 'AUD', name: 'Dólar australiano' },
  { code: 'SEK', name: 'Coroa sueca' },
  { code: 'PLN', name: 'Zlóti polaco' },
  { code: 'DKK', name: 'Coroa dinamarquesa' },
  { code: 'NOK', name: 'Coroa norueguesa' },
  { code: 'CZK', name: 'Coroa checa' },
  { code: 'HUF', name: 'Florim húngaro' },
  { code: 'NZD', name: 'Dólar neozelandês' },
  { code: 'CNY', name: 'Iuane chinês' },
] as const;

export const BASE_CURRENCY = 'EUR';

/** Taxas por 1 EUR. EUR pode estar ausente (vale 1). */
export type RatesPerEur = Readonly<Record<string, number>>;

export function isSupportedCurrency(code: string): boolean {
  return CURRENCIES.some((c) => c.code === code);
}

export function currencyName(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.name ?? code;
}

/**
 * Taxa de 1 unidade de `code` expressa em EUR invertido, ou seja,
 * quantas unidades de `code` vale 1 EUR. Devolve null se a moeda
 * não estiver nas taxas recebidas - nunca inventa um valor.
 */
export function ratePerEur(code: string, rates: RatesPerEur): number | null {
  if (code === BASE_CURRENCY) return 1;
  const rate = rates[code];
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
    return null;
  }
  return rate;
}

/**
 * Taxa unitária de `from` para `to`: quantas unidades de `to`
 * vale 1 unidade de `from`. Calculada por cruzamento via EUR.
 * Devolve null se alguma das taxas estiver em falta.
 */
export function unitRate(
  from: string,
  to: string,
  rates: RatesPerEur,
): number | null {
  const fromPerEur = ratePerEur(from, rates);
  const toPerEur = ratePerEur(to, rates);
  if (fromPerEur === null || toPerEur === null) return null;
  return toPerEur / fromPerEur;
}

/**
 * Converte `amount` de `from` para `to`.
 * Devolve null para montante inválido (não finito ou negativo)
 * ou taxa em falta.
 */
export function convert(
  amount: number,
  from: string,
  to: string,
  rates: RatesPerEur,
): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  const rate = unitRate(from, to, rates);
  if (rate === null) return null;
  return amount * rate;
}

/** Troca origem e destino (botão de inversão). */
export function swapCurrencies(
  from: string,
  to: string,
): { from: string; to: string } {
  return { from: to, to: from };
}

/**
 * Interpreta o montante escrito pelo utilizador, aceitando o formato
 * português ("1.234,56", "12,5") e também "12.5".
 * Devolve null para texto vazio, inválido ou negativo.
 */
export function parseAmountInput(input: string): number | null {
  const cleaned = input.replace(/[\s\u00a0\u202f]/g, '');
  if (cleaned === '') return null;

  let normalized: string;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    // Formato pt-PT completo: '.' separa milhares, ',' é o decimal.
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  } else {
    normalized = cleaned;
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

const currencyFormatters = new Map<string, Intl.NumberFormat>();

/** Formata um montante como moeda em pt-PT, ex.: "1 234,56 €". */
export function formatCurrency(amount: number, code: string): string {
  let formatter = currencyFormatters.get(code);
  if (!formatter) {
    formatter = new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: code,
    });
    currencyFormatters.set(code, formatter);
  }
  return formatter.format(amount);
}

const rateFormatter = new Intl.NumberFormat('pt-PT', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
});

/** Formata uma taxa unitária em pt-PT, ex.: "1,0704". */
export function formatRate(rate: number): string {
  return rateFormatter.format(rate);
}

const percentFormatter = new Intl.NumberFormat('pt-PT', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formata uma variação percentual em pt-PT, ex.: "2,60" (sem o sinal %). */
export function formatPercent(value: number): string {
  return percentFormatter.format(value);
}

const dateFormatter = new Intl.DateTimeFormat('pt-PT', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Formata uma data ISO (AAAA-MM-DD) em pt-PT, ex.: "18 de dezembro de 2026". */
export function formatSourceDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  return dateFormatter.format(parsed);
}

/** Valida e converte "AAAA-MM-DD" para Date UTC; null se inválida. */
export function parseIsoDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day)),
  );
  // Rejeita datas que "transbordam" (ex.: 2026-02-31).
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) {
    return null;
  }
  return date;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Intervalo dos últimos `days` dias (incluindo hoje), em ISO,
 * para o endpoint de histórico da Frankfurter.
 */
export function historyRange(
  end: Date,
  days = 30,
): { start: string; end: string } {
  const endUtc = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()),
  );
  const startUtc = new Date(endUtc);
  startUtc.setUTCDate(startUtc.getUTCDate() - (days - 1));
  return { start: toIsoDate(startUtc), end: toIsoDate(endUtc) };
}

/* ------------------------------------------------------------------ */
/* Parsing das respostas Frankfurter                                   */
/* ------------------------------------------------------------------ */

export interface LatestRates {
  base: string;
  /** Data das taxas (AAAA-MM-DD), tal como vem da fonte. */
  date: string;
  rates: Record<string, number>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/**
 * Valida a resposta de `/v1/latest?base=EUR`.
 * Lança Error com mensagem clara se a forma não for a esperada -
 * a interface mostra esse erro em vez de taxas inventadas.
 */
export function parseLatestResponse(json: unknown): LatestRates {
  if (!isRecord(json)) {
    throw new Error('Resposta da API em formato inesperado.');
  }
  const { base, date, rates } = json;
  if (typeof base !== 'string' || typeof date !== 'string' || !isRecord(rates)) {
    throw new Error('Resposta da API sem base, data ou taxas.');
  }
  if (!parseIsoDate(date)) {
    throw new Error('A API devolveu uma data inválida.');
  }
  const parsedRates: Record<string, number> = {};
  for (const [code, value] of Object.entries(rates)) {
    if (isPositiveFiniteNumber(value)) {
      parsedRates[code] = value;
    }
  }
  if (Object.keys(parsedRates).length === 0) {
    throw new Error('A API não devolveu nenhuma taxa válida.');
  }
  return { base, date, rates: parsedRates };
}

export interface HistoryPoint {
  /** AAAA-MM-DD */
  date: string;
  /** Taxa unitária de origem para destino nesse dia. */
  rate: number;
}

/**
 * Valida a resposta de `/v1/<inicio>..<fim>?base=EUR&symbols=USD` e devolve
 * a série ordenada por data. Dias sem a moeda pedida ou com valores
 * inválidos são ignorados (fins de semana e feriados já nem vêm da
 * API, porque o BCE só publica em dias úteis).
 */
export function parseHistoryResponse(
  json: unknown,
  to: string,
): HistoryPoint[] {
  if (!isRecord(json) || !isRecord(json.rates)) {
    throw new Error('Resposta de histórico em formato inesperado.');
  }
  const points: HistoryPoint[] = [];
  for (const [date, dayRates] of Object.entries(json.rates)) {
    if (!parseIsoDate(date) || !isRecord(dayRates)) continue;
    const rate = dayRates[to];
    if (isPositiveFiniteNumber(rate)) {
      points.push({ date, rate });
    }
  }
  points.sort((a, b) => a.date.localeCompare(b.date));
  return points;
}

export interface HistoryStats {
  first: HistoryPoint;
  last: HistoryPoint;
  min: HistoryPoint;
  max: HistoryPoint;
  /** Variação percentual do primeiro para o último ponto. */
  changePercent: number;
}

export function historyStats(points: readonly HistoryPoint[]): HistoryStats | null {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;
  let min = first;
  let max = first;
  for (const point of points) {
    if (point.rate < min.rate) min = point;
    if (point.rate > max.rate) max = point;
  }
  return {
    first,
    last,
    min,
    max,
    changePercent: ((last.rate - first.rate) / first.rate) * 100,
  };
}

/* ------------------------------------------------------------------ */
/* Geometria do gráfico SVG                                            */
/* ------------------------------------------------------------------ */

export interface ChartGeometry {
  /** Atributo `points` de um <polyline>. */
  polylinePoints: string;
  /** Coordenadas de cada ponto, na mesma ordem da série. */
  coords: { x: number; y: number }[];
  minRate: number;
  maxRate: number;
}

/**
 * Converte a série em coordenadas SVG. A escala vertical usa o
 * mínimo/máximo da série com uma pequena margem, para a variação
 * ser visível sem exagerar. Série plana fica centrada.
 */
export function buildChartGeometry(
  points: readonly HistoryPoint[],
  width: number,
  height: number,
  padding: number,
): ChartGeometry | null {
  if (points.length === 0) return null;
  const rates = points.map((p) => p.rate);
  const rawMin = Math.min(...rates);
  const rawMax = Math.max(...rates);
  const span = rawMax - rawMin;
  const margin = span === 0 ? Math.max(rawMax * 0.01, 0.0001) : span * 0.12;
  const minRate = rawMin - margin;
  const maxRate = rawMax + margin;

  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;
  const coords = points.map((point, index) => {
    const x =
      points.length === 1
        ? width / 2
        : padding + (index / (points.length - 1)) * innerWidth;
    const y =
      padding +
      (1 - (point.rate - minRate) / (maxRate - minRate)) * innerHeight;
    return { x, y };
  });

  return {
    polylinePoints: coords
      .map((c) => `${c.x.toFixed(2)},${c.y.toFixed(2)}`)
      .join(' '),
    coords,
    minRate: rawMin,
    maxRate: rawMax,
  };
}

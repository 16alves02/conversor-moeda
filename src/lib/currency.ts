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

import { localeFor, messages, type Lang } from './i18n';

export type { Lang };

export interface CurrencyInfo {
  /** Código ISO 4217, ex.: "EUR". */
  code: string;
  /** Nome em português europeu. */
  name: string;
  /** Nome em inglês. */
  nameEn: string;
}

/** Moedas suportadas (subconjunto das taxas de referência do BCE). */
export const CURRENCIES: readonly CurrencyInfo[] = [
  { code: 'EUR', name: 'Euro', nameEn: 'Euro' },
  { code: 'USD', name: 'Dólar dos Estados Unidos', nameEn: 'US dollar' },
  { code: 'GBP', name: 'Libra esterlina', nameEn: 'Pound sterling' },
  { code: 'CHF', name: 'Franco suíço', nameEn: 'Swiss franc' },
  { code: 'JPY', name: 'Iene japonês', nameEn: 'Japanese yen' },
  { code: 'BRL', name: 'Real brasileiro', nameEn: 'Brazilian real' },
  { code: 'CAD', name: 'Dólar canadiano', nameEn: 'Canadian dollar' },
  { code: 'AUD', name: 'Dólar australiano', nameEn: 'Australian dollar' },
  { code: 'SEK', name: 'Coroa sueca', nameEn: 'Swedish krona' },
  { code: 'PLN', name: 'Zlóti polaco', nameEn: 'Polish zloty' },
  { code: 'DKK', name: 'Coroa dinamarquesa', nameEn: 'Danish krone' },
  { code: 'NOK', name: 'Coroa norueguesa', nameEn: 'Norwegian krone' },
  { code: 'CZK', name: 'Coroa checa', nameEn: 'Czech koruna' },
  { code: 'HUF', name: 'Florim húngaro', nameEn: 'Hungarian forint' },
  { code: 'NZD', name: 'Dólar neozelandês', nameEn: 'New Zealand dollar' },
  { code: 'CNY', name: 'Iuane chinês', nameEn: 'Chinese yuan' },
] as const;

export const BASE_CURRENCY = 'EUR';

/** Taxas por 1 EUR. EUR pode estar ausente (vale 1). */
export type RatesPerEur = Readonly<Record<string, number>>;

export function isSupportedCurrency(code: string): boolean {
  return CURRENCIES.some((c) => c.code === code);
}

export function currencyName(code: string, lang: Lang = 'pt'): string {
  const currency = CURRENCIES.find((c) => c.code === code);
  if (!currency) return code;
  return lang === 'en' ? currency.nameEn : currency.name;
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
export function parseAmountInput(input: string, lang: Lang = 'pt'): number | null {
  const cleaned = input.replace(/[\s\u00a0\u202f]/g, '');
  if (cleaned === '') return null;

  let normalized: string;
  if (lang === 'en' && cleaned.includes(',') && cleaned.includes('.')) {
    // Formato en-GB completo: ',' separa milhares, '.' é o decimal.
    normalized = cleaned.replace(/,/g, '');
  } else if (lang === 'en' && /^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    // "1,234" em inglês é milhar, não decimal.
    normalized = cleaned.replace(/,/g, '');
  } else if (cleaned.includes(',') && cleaned.includes('.')) {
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

/** Formata um montante como moeda no locale do idioma, ex.: "1 234,56 €" / "€1,234.56". */
export function formatCurrency(amount: number, code: string, lang: Lang = 'pt'): string {
  const key = `${lang}:${code}`;
  let formatter = currencyFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(localeFor(lang), {
      style: 'currency',
      currency: code,
    });
    currencyFormatters.set(key, formatter);
  }
  return formatter.format(amount);
}

const rateFormatters: Record<Lang, Intl.NumberFormat> = {
  pt: new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 6 }),
  en: new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 6 }),
};

/** Formata uma taxa unitária, ex.: "1,0704" (pt) / "1.0704" (en). */
export function formatRate(rate: number, lang: Lang = 'pt'): string {
  return rateFormatters[lang].format(rate);
}

const percentFormatters: Record<Lang, Intl.NumberFormat> = {
  pt: new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  en: new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};

/** Formata uma variação percentual, ex.: "2,60" / "2.60" (sem o sinal %). */
export function formatPercent(value: number, lang: Lang = 'pt'): string {
  return percentFormatters[lang].format(value);
}

const dateFormatters: Record<Lang, Intl.DateTimeFormat> = {
  pt: new Intl.DateTimeFormat('pt-PT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }),
  en: new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }),
};

/** Formata uma data ISO, ex.: "18 de dezembro de 2026" / "18 December 2026". */
export function formatSourceDate(isoDate: string, lang: Lang = 'pt'): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  return dateFormatters[lang].format(parsed);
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
export function parseLatestResponse(json: unknown, lang: Lang = 'pt'): LatestRates {
  if (!isRecord(json)) {
    throw new Error(messages[lang].parseUnexpected);
  }
  const { base, date, rates } = json;
  if (typeof base !== 'string' || typeof date !== 'string' || !isRecord(rates)) {
    throw new Error(messages[lang].parseMissing);
  }
  if (!parseIsoDate(date)) {
    throw new Error(messages[lang].parseBadDate);
  }
  const parsedRates: Record<string, number> = {};
  for (const [code, value] of Object.entries(rates)) {
    if (isPositiveFiniteNumber(value)) {
      parsedRates[code] = value;
    }
  }
  if (Object.keys(parsedRates).length === 0) {
    throw new Error(messages[lang].parseNoRates);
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
  lang: Lang = 'pt',
): HistoryPoint[] {
  if (!isRecord(json) || !isRecord(json.rates)) {
    throw new Error(messages[lang].parseHistoryUnexpected);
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

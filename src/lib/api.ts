/**
 * Acesso à API Frankfurter (taxas de referência do BCE, sem chave).
 *
 * - Últimas taxas:  GET https://api.frankfurter.dev/v1/latest?base=EUR
 * - Histórico:      GET https://api.frankfurter.dev/v1/<inicio>..<fim>?base=EUR&symbols=USD
 *
 * O domínio antigo (api.frankfurter.app) responde 301 para este sem
 * cabeçalhos CORS no redirecionamento, e o browser bloqueia o fetch
 * cross-origin. Por isso aponta-se diretamente para api.frankfurter.dev/v1,
 * que responde 200 com access-control-allow-origin: *.
 *
 * Qualquer falha (rede, HTTP, formato) é lançada como Error com
 * mensagem em pt-PT. Nunca se devolvem taxas de reserva inventadas.
 */
import {
  historyRange,
  parseHistoryResponse,
  parseLatestResponse,
  type HistoryPoint,
  type LatestRates,
} from './currency';

export const API_BASE = 'https://api.frankfurter.dev/v1';

export function latestUrl(): string {
  return `${API_BASE}/latest?base=EUR`;
}

export function historyUrl(from: string, to: string, end: Date): string {
  const { start, end: endIso } = historyRange(end, 30);
  return `${API_BASE}/${start}..${endIso}?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`;
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new Error(
      'Não foi possível contactar a API de taxas. Verifica a ligação à internet e tenta novamente.',
    );
  }
  if (!response.ok) {
    throw new Error(
      `A API de taxas respondeu com erro (HTTP ${response.status}). Tenta novamente daqui a pouco.`,
    );
  }
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new Error('A API de taxas devolveu uma resposta ilegível.');
  }
}

/** Taxas mais recentes com base EUR (um pedido serve todos os pares). */
export async function fetchLatestRates(
  signal?: AbortSignal,
): Promise<LatestRates> {
  return parseLatestResponse(await fetchJson(latestUrl(), signal));
}

/** Série dos últimos 30 dias para o par origem -> destino. */
export async function fetchHistory(
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<HistoryPoint[]> {
  const json = await fetchJson(historyUrl(from, to, new Date()), signal);
  return parseHistoryResponse(json, to);
}

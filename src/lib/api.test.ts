import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchHistory, fetchLatestRates } from './api';

/**
 * Testes do acesso à rede com fetch simulado (sem pedidos reais):
 * sucesso, falha de rede, erro HTTP e resposta ilegível têm de
 * resultar em dados validados ou em erro claro em pt-PT - nunca
 * em taxas inventadas.
 */

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(impl: (url: string) => Promise<unknown>): string[] {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      calls.push(url);
      return impl(url);
    }),
  );
  return calls;
}

function jsonResponse(body: unknown, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: () => Promise.resolve(body),
  });
}

describe('fetchLatestRates', () => {
  it('pede o endpoint novo e devolve as taxas validadas', async () => {
    const calls = stubFetch(() =>
      jsonResponse({
        amount: 1.0,
        base: 'EUR',
        date: '2026-12-18',
        rates: { USD: 1.0704, GBP: 0.83648 },
      }),
    );
    const data = await fetchLatestRates();
    expect(calls).toEqual(['https://api.frankfurter.dev/v1/latest?base=EUR']);
    expect(data.date).toBe('2026-12-18');
    expect(data.rates.USD).toBe(1.0704);
  });

  it('falha de rede simulada dá erro claro em pt-PT, sem taxas inventadas', async () => {
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(fetchLatestRates()).rejects.toThrow(
      'Não foi possível contactar a API de taxas. Verifica a ligação à internet e tenta novamente.',
    );
  });

  it('erro HTTP simulado dá erro com o código, sem taxas inventadas', async () => {
    stubFetch(() => jsonResponse({}, false, 503));
    await expect(fetchLatestRates()).rejects.toThrow(
      'A API de taxas respondeu com erro (HTTP 503). Tenta novamente daqui a pouco.',
    );
  });

  it('resposta ilegível simulada dá erro claro', async () => {
    stubFetch(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.reject(new SyntaxError('Unexpected token')),
      }),
    );
    await expect(fetchLatestRates()).rejects.toThrow(
      'A API de taxas devolveu uma resposta ilegível.',
    );
  });
});

describe('fetchHistory', () => {
  it('pede o histórico com base/symbols no endpoint novo', async () => {
    const calls = stubFetch(() =>
      jsonResponse({
        amount: 1.0,
        base: 'EUR',
        start_date: '2026-11-20',
        end_date: '2026-12-18',
        rates: {
          '2026-12-17': { USD: 1.0733 },
          '2026-12-18': { USD: 1.0704 },
        },
      }),
    );
    const points = await fetchHistory('EUR', 'USD');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatch(
      /^https:\/\/api\.frankfurter\.dev\/v1\/\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}\?base=EUR&symbols=USD$/,
    );
    expect(points).toEqual([
      { date: '2026-12-17', rate: 1.0733 },
      { date: '2026-12-18', rate: 1.0704 },
    ]);
  });

  it('falha de rede no histórico também dá erro claro', async () => {
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(fetchHistory('EUR', 'USD')).rejects.toThrow(
      'Não foi possível contactar a API de taxas.',
    );
  });
});

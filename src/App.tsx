import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchHistory, fetchLatestRates } from './lib/api';
import {
  CURRENCIES,
  convert,
  currencyName,
  formatCurrency,
  formatRate,
  formatSourceDate,
  historyStats,
  parseAmountInput,
  swapCurrencies,
  unitRate,
  type HistoryPoint,
  type LatestRates,
} from './lib/currency';
import { HistoryChart } from './components/HistoryChart';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; message: string };

const QUICK_AMOUNTS = [10, 50, 100, 500, 1000] as const;

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Ocorreu um erro inesperado ao obter as taxas.';
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export default function App() {
  const [amountInput, setAmountInput] = useState('100');
  const [from, setFrom] = useState('EUR');
  const [to, setTo] = useState('USD');
  const [ratesState, setRatesState] = useState<LoadState<LatestRates>>({
    status: 'loading',
  });
  const [historyState, setHistoryState] = useState<LoadState<HistoryPoint[]>>({
    status: 'loading',
  });
  const [reloadCount, setReloadCount] = useState(0);
  const amountRef = useRef<HTMLInputElement>(null);

  // Taxas mais recentes (base EUR): um pedido serve todos os pares.
  useEffect(() => {
    const controller = new AbortController();
    setRatesState({ status: 'loading' });
    fetchLatestRates(controller.signal)
      .then((data) => setRatesState({ status: 'ready', data }))
      .catch((error: unknown) => {
        if (!isAbort(error)) {
          setRatesState({ status: 'error', message: errorMessage(error) });
        }
      });
    return () => controller.abort();
  }, [reloadCount]);

  // Histórico de 30 dias do par selecionado.
  useEffect(() => {
    if (from === to) {
      setHistoryState({ status: 'ready', data: [] });
      return;
    }
    const controller = new AbortController();
    setHistoryState({ status: 'loading' });
    fetchHistory(from, to, controller.signal)
      .then((data) => setHistoryState({ status: 'ready', data }))
      .catch((error: unknown) => {
        if (!isAbort(error)) {
          setHistoryState({ status: 'error', message: errorMessage(error) });
        }
      });
    return () => controller.abort();
  }, [from, to, reloadCount]);

  const amount = parseAmountInput(amountInput);
  const rates = ratesState.status === 'ready' ? ratesState.data.rates : null;

  const result = useMemo(() => {
    if (amount === null || rates === null) return null;
    return convert(amount, from, to, rates);
  }, [amount, from, to, rates]);

  const rate = rates === null ? null : unitRate(from, to, rates);
  const inverseRate = rates === null ? null : unitRate(to, from, rates);

  const handleSwap = useCallback(() => {
    const swapped = swapCurrencies(from, to);
    setFrom(swapped.from);
    setTo(swapped.to);
  }, [from, to]);

  const handleQuickAmount = useCallback((value: number) => {
    setAmountInput(String(value));
    amountRef.current?.focus();
  }, []);

  const amountInvalid = amountInput.trim() !== '' && amount === null;
  const stats =
    historyState.status === 'ready' ? historyStats(historyState.data) : null;

  return (
    <div className="page">
      <a className="skip-link" href="#conversor">
        Saltar para o conversor
      </a>

      <header className="site-header">
        <p className="brand">
          <span className="brand__mark" aria-hidden="true">
            €
          </span>
          Conversor<span className="brand__accent">.</span>
        </p>
        <p className="site-header__note">
          Taxas de referência do BCE, via Frankfurter
        </p>
      </header>

      <main className="layout">
        <section className="hero" aria-labelledby="titulo">
          <h1 id="titulo">
            Quanto vale o teu dinheiro, <em>sem rodeios</em>.
          </h1>
          <p className="hero__lead">
            Conversão entre as principais moedas com base no euro, usando as
            taxas de referência diárias do Banco Central Europeu. Sem contas,
            sem chave de API, sem taxas inventadas.
          </p>
          {ratesState.status === 'ready' ? (
            <p className="hero__meta">
              Taxas de{' '}
              <time dateTime={ratesState.data.date}>
                {formatSourceDate(ratesState.data.date)}
              </time>{' '}
              - o BCE publica em dias úteis, por isso a data pode não ser a de
              hoje.
            </p>
          ) : null}
        </section>

        <section
          id="conversor"
          className="card converter"
          aria-labelledby="conversor-titulo"
          aria-busy={ratesState.status === 'loading'}
        >
          <h2 id="conversor-titulo" className="card__title">
            Converter
          </h2>

          {ratesState.status === 'error' ? (
            <div className="alert" role="alert">
              <p>
                <strong>Não foi possível obter as taxas.</strong>{' '}
                {ratesState.message}
              </p>
              <p className="alert__note">
                Sem resposta da fonte não mostramos nenhuma conversão - mais
                vale um erro claro do que um número inventado.
              </p>
              <button
                type="button"
                className="button button--primary"
                onClick={() => setReloadCount((count) => count + 1)}
              >
                Tentar novamente
              </button>
            </div>
          ) : null}

          <div className="converter__grid">
            <div className="field field--amount">
              <label htmlFor="montante">Montante</label>
              <input
                ref={amountRef}
                id="montante"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={amountInput}
                onChange={(event) => setAmountInput(event.target.value)}
                aria-invalid={amountInvalid}
                aria-describedby={
                  amountInvalid ? 'montante-erro' : 'montante-ajuda'
                }
                placeholder="Ex.: 100 ou 1.234,56"
              />
              {amountInvalid ? (
                <p id="montante-erro" className="field__error" role="alert">
                  Escreve um montante válido, por exemplo 100 ou 12,50.
                </p>
              ) : (
                <p id="montante-ajuda" className="field__hint">
                  Aceita vírgula decimal, como 12,50.
                </p>
              )}
              <div className="quick-amounts" aria-label="Montantes rápidos">
                {QUICK_AMOUNTS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className="chip"
                    onClick={() => handleQuickAmount(value)}
                    aria-pressed={amount === value}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="de">De</label>
              <select
                id="de"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              >
                {CURRENCIES.map((currency) => (
                  <option key={currency.code} value={currency.code}>
                    {currency.code} - {currency.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="swap"
              onClick={handleSwap}
              aria-label={`Inverter moedas: passar de ${currencyName(from)} para ${currencyName(to)} a ${currencyName(to)} para ${currencyName(from)}`}
              title="Inverter moedas"
            >
              <span aria-hidden="true">⇄</span>
            </button>

            <div className="field">
              <label htmlFor="para">Para</label>
              <select
                id="para"
                value={to}
                onChange={(event) => setTo(event.target.value)}
              >
                {CURRENCIES.map((currency) => (
                  <option key={currency.code} value={currency.code}>
                    {currency.code} - {currency.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="result" aria-live="polite">
            {ratesState.status === 'loading' ? (
              <p className="result__loading">
                <span className="spinner" aria-hidden="true" /> A obter as
                taxas mais recentes…
              </p>
            ) : ratesState.status === 'ready' && amount !== null && result !== null ? (
              <>
                <p className="result__from">
                  {formatCurrency(amount, from)} =
                </p>
                <p className="result__value">{formatCurrency(result, to)}</p>
                {rate !== null && inverseRate !== null ? (
                  <p className="result__rates">
                    1 {from} = {formatRate(rate)} {to}
                    <span aria-hidden="true"> · </span>
                    1 {to} = {formatRate(inverseRate)} {from}
                  </p>
                ) : null}
              </>
            ) : ratesState.status === 'ready' ? (
              <p className="result__placeholder">
                Escreve um montante para veres a conversão.
              </p>
            ) : null}
          </div>

          {ratesState.status === 'ready' ? (
            <p className="source">
              Fonte: Frankfurter (dados do Banco Central Europeu), taxas de{' '}
              <time dateTime={ratesState.data.date}>
                {formatSourceDate(ratesState.data.date)}
              </time>
              .{' '}
              <button
                type="button"
                className="link-button"
                onClick={() => setReloadCount((count) => count + 1)}
              >
                Atualizar
              </button>
            </p>
          ) : null}
        </section>

        <section
          className="card history"
          aria-labelledby="historico-titulo"
          aria-busy={historyState.status === 'loading'}
        >
          <div className="card__header">
            <h2 id="historico-titulo" className="card__title">
              Últimos 30 dias
            </h2>
            <p className="card__subtitle">
              1 {from} em {to}, dias úteis
            </p>
          </div>

          {from === to ? (
            <p className="empty">
              Escolhe duas moedas diferentes para veres o histórico.
            </p>
          ) : historyState.status === 'loading' ? (
            <p className="result__loading">
              <span className="spinner" aria-hidden="true" /> A carregar o
              histórico…
            </p>
          ) : historyState.status === 'error' ? (
            <div className="alert" role="alert">
              <p>
                <strong>Histórico indisponível.</strong> {historyState.message}
              </p>
              <button
                type="button"
                className="button button--primary"
                onClick={() => setReloadCount((count) => count + 1)}
              >
                Tentar novamente
              </button>
            </div>
          ) : historyState.data.length === 0 ? (
            <p className="empty">
              A fonte não devolveu valores para este par nos últimos 30 dias.
            </p>
          ) : (
            <>
              <HistoryChart from={from} to={to} points={historyState.data} />
              {stats ? (
                <dl className="stats">
                  <div>
                    <dt>Mínimo</dt>
                    <dd>
                      {formatRate(stats.min.rate)} {to}
                      <span className="stats__date">
                        {formatSourceDate(stats.min.date)}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Máximo</dt>
                    <dd>
                      {formatRate(stats.max.rate)} {to}
                      <span className="stats__date">
                        {formatSourceDate(stats.max.date)}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Dias com taxa</dt>
                    <dd>{historyState.data.length}</dd>
                  </div>
                </dl>
              ) : null}
              <details className="history-table">
                <summary>Ver valores em tabela</summary>
                <div className="table-scroll">
                  <table>
                    <caption>
                      Taxa diária de 1 {from} para {to} nos últimos 30 dias
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Data</th>
                        <th scope="col">1 {from} =</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...historyState.data].reverse().map((point) => (
                        <tr key={point.date}>
                          <th scope="row">
                            <time dateTime={point.date}>
                              {formatSourceDate(point.date)}
                            </time>
                          </th>
                          <td>
                            {formatRate(point.rate)} {to}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )}
        </section>

        <section className="card rates" aria-labelledby="taxas-titulo">
          <div className="card__header">
            <h2 id="taxas-titulo" className="card__title">
              Taxas face ao euro
            </h2>
            <p className="card__subtitle">
              Carrega numa moeda para a usares como destino.
            </p>
          </div>
          {ratesState.status === 'loading' ? (
            <p className="result__loading">
              <span className="spinner" aria-hidden="true" /> A obter as
              taxas…
            </p>
          ) : ratesState.status === 'error' ? (
            <p className="empty">
              Sem taxas para mostrar enquanto a fonte não responder.
            </p>
          ) : (
            <ul className="rates__grid">
              {CURRENCIES.filter((currency) => currency.code !== 'EUR').map(
                (currency) => {
                  const value = ratesState.data.rates[currency.code];
                  return (
                    <li key={currency.code}>
                      <button
                        type="button"
                        className="rate-card"
                        onClick={() => setTo(currency.code)}
                        aria-pressed={to === currency.code}
                        aria-label={`Converter para ${currency.name} (${currency.code})`}
                      >
                        <span className="rate-card__code">{currency.code}</span>
                        <span className="rate-card__name">{currency.name}</span>
                        <span className="rate-card__value">
                          {value === undefined
                            ? 'sem taxa'
                            : `1 € = ${formatRate(value)}`}
                        </span>
                      </button>
                    </li>
                  );
                },
              )}
            </ul>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <p>
          Taxas de referência do BCE para fins informativos - não são taxas de
          câmbio comerciais nem cotações em tempo real. O banco ou a casa de
          câmbio aplicam sempre a sua própria margem.
        </p>
        <p>
          Dados: <span className="mono">api.frankfurter.app</span> (Frankfurter,
          sem chave de API).
        </p>
      </footer>
    </div>
  );
}

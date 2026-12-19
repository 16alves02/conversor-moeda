import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchHistory, fetchLatestRates } from './lib/api';
import {
  CURRENCIES,
  convert,
  currencyName,
  formatCurrency,
  formatPercent,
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
  const tickerItems =
    ratesState.status === 'ready'
      ? CURRENCIES.filter((currency) => currency.code !== 'EUR').flatMap(
          (currency) => {
            const value = ratesState.data.rates[currency.code];
            return value === undefined
              ? []
              : [{ code: currency.code, name: currency.name, value }];
          },
        )
      : [];
  const stats =
    historyState.status === 'ready' ? historyStats(historyState.data) : null;

  return (
    <div className="page">
      <a className="skip-link" href="#conversor">
        Saltar para o conversor
      </a>

      {/* Fita de cotações: cada valor é um botão que põe essa moeda
          como destino da conversão. */}
      <div className="ticker">
        <p className="ticker__stamp">
          {ratesState.status === 'ready' ? (
            <>
              1&nbsp;€, BCE&nbsp;
              <time dateTime={ratesState.data.date}>
                {formatSourceDate(ratesState.data.date)}
              </time>
            </>
          ) : ratesState.status === 'error' ? (
            'Sem cotações - a fonte não respondeu'
          ) : (
            'A pedir as cotações ao BCE…'
          )}
        </p>
        {tickerItems.length > 0 ? (
          <ul
            className="ticker__list"
            aria-label="Cotações face ao euro. Carrega numa moeda para a usares como destino."
          >
            {tickerItems.map((item) => (
              <li key={item.code}>
                <button
                  type="button"
                  className="ticker__item"
                  onClick={() => setTo(item.code)}
                  aria-pressed={to === item.code}
                  aria-label={`Converter para ${item.name} (${item.code}): 1 euro vale ${formatRate(item.value)}`}
                  title={`Converter para ${item.code}`}
                >
                  <span className="ticker__pair">{item.code}</span>{' '}
                  <span className="ticker__value">{formatRate(item.value)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <header className="site-header">
        <div className="site-header__brand">
          <p className="brand">O Câmbio</p>
          <p className="site-header__note">
            Conversor de moeda com as taxas de referência do Banco Central
            Europeu, via Frankfurter. Sem conta e sem chave de API.
          </p>
        </div>
        <div className="seal" aria-label="Data e origem das taxas">
          {ratesState.status === 'ready' ? (
            <>
              <p className="seal__date">
                <time dateTime={ratesState.data.date}>
                  {formatSourceDate(ratesState.data.date)}
                </time>
              </p>
              <p className="seal__note">
                Taxa de referência do BCE dessa data. O BCE publica em dias
                úteis, por isso ao fim de semana a data fica a de sexta-feira.
              </p>
            </>
          ) : ratesState.status === 'error' ? (
            <>
              <p className="seal__date">Sem taxas</p>
              <p className="seal__note">
                A fonte não respondeu. Sem taxa da fonte, não há conversão.
              </p>
            </>
          ) : (
            <>
              <p className="seal__date">A carregar…</p>
              <p className="seal__note">A pedir as taxas mais recentes.</p>
            </>
          )}
        </div>
      </header>

      <main className="layout">
        <section
          id="conversor"
          className="panel converter"
          aria-labelledby="titulo"
          aria-busy={ratesState.status === 'loading'}
        >
          <div className="panel__head">
            <h1 id="titulo">Mesa de câmbio</h1>
            <p className="panel__pair" aria-hidden="true">
              {from} → {to}
            </p>
          </div>
          <p className="converter__intro">
            A conta usa a taxa de referência do BCE, não a do teu banco: serve
            para saberes quanto vale antes de pagares ou trocares, sabendo que
            a margem de quem troca ainda vai sair daqui.
          </p>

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
                className="button"
                onClick={() => setReloadCount((count) => count + 1)}
              >
                Tentar novamente
              </button>
            </div>
          ) : null}

          <div className="field field--amount">
            <label htmlFor="montante">Montante a converter</label>
            <input
              ref={amountRef}
              id="montante"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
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
                Vírgula ou ponto decimal, tanto faz: 12,50 e 12.50 dão o
                mesmo.
              </p>
            )}
            <p className="quick-amounts">
              <span className="quick-amounts__label">Preencher com</span>
              {QUICK_AMOUNTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className="quick-amounts__button"
                  onClick={() => handleQuickAmount(value)}
                  aria-pressed={amount === value}
                >
                  {value}
                </button>
              ))}
            </p>
          </div>

          <div className="converter__pair">
            <div className="field">
              <label htmlFor="de">Moeda que tens</label>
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
            >
              <span aria-hidden="true">⇄</span> inverter
            </button>

            <div className="field">
              <label htmlFor="para">Moeda que queres</label>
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
              <p className="result__status">
                <span className="spinner" aria-hidden="true" /> A obter as
                taxas mais recentes…
              </p>
            ) : ratesState.status === 'ready' && amount !== null && result !== null ? (
              <>
                <div className="result__main">
                  <p className="result__from">
                    {formatCurrency(amount, from)} valem
                  </p>
                  <p className="result__value" key={formatCurrency(result, to)}>{formatCurrency(result, to)}</p>
                </div>
                <dl className="result__detail">
                  {rate !== null ? (
                    <div>
                      <dt>Taxa usada</dt>
                      <dd>
                        1 {from} = {formatRate(rate)} {to}
                      </dd>
                    </div>
                  ) : null}
                  {inverseRate !== null ? (
                    <div>
                      <dt>Na volta</dt>
                      <dd>
                        1 {to} = {formatRate(inverseRate)} {from}
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <dt>Data da taxa</dt>
                    <dd>
                      <time dateTime={ratesState.data.date}>
                        {formatSourceDate(ratesState.data.date)}
                      </time>
                    </dd>
                  </div>
                  <div>
                    <dt>Margem bancária</dt>
                    <dd>Não incluída</dd>
                  </div>
                </dl>
              </>
            ) : ratesState.status === 'ready' ? (
              <p className="result__status">
                Escreve um montante para veres a conversão.
              </p>
            ) : (
              <p className="result__status">
                Sem taxas, sem resultado. Tenta novamente acima.
              </p>
            )}
          </div>

          {ratesState.status === 'ready' ? (
            <p className="source">
              Fonte: Frankfurter, com os dados do Banco Central Europeu.{' '}
              <button
                type="button"
                className="link-button"
                onClick={() => setReloadCount((count) => count + 1)}
              >
                Pedir outra vez
              </button>{' '}
              - só muda alguma coisa se o BCE já tiver publicado taxas novas.
            </p>
          ) : null}
        </section>

        <section
          className="panel history"
          aria-labelledby="historico-titulo"
          aria-busy={historyState.status === 'loading'}
        >
          <div className="panel__head">
            <h2 id="historico-titulo">
              {from}/{to} nos últimos 30 dias
            </h2>
            {stats ? (
              <p className="history__last">
                {formatRate(stats.last.rate)} {to}{' '}
                <span
                  className={
                    stats.changePercent >= 0
                      ? 'history__change history__change--up'
                      : 'history__change history__change--down'
                  }
                >
                  {stats.changePercent >= 0 ? '▲ +' : '▼ -'}
                  {formatPercent(Math.abs(stats.changePercent))}%
                </span>
              </p>
            ) : null}
          </div>

          {from === to ? (
            <p className="empty">
              Com a mesma moeda dos dois lados a taxa é sempre 1. Escolhe duas
              moedas diferentes para veres o histórico.
            </p>
          ) : historyState.status === 'loading' ? (
            <p className="status-line">
              <span className="spinner" aria-hidden="true" /> A carregar o
              histórico de {from}/{to}…
            </p>
          ) : historyState.status === 'error' ? (
            <div className="alert" role="alert">
              <p>
                <strong>Histórico indisponível.</strong> {historyState.message}
              </p>
              <button
                type="button"
                className="button"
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
                    <dt>Variação em 30 dias</dt>
                    <dd
                      className={
                        stats.changePercent >= 0 ? 'stats__up' : 'stats__down'
                      }
                    >
                      {stats.changePercent >= 0 ? '+' : '-'}
                      {formatPercent(Math.abs(stats.changePercent))}%
                    </dd>
                  </div>
                  <div>
                    <dt>Dias com taxa publicada</dt>
                    <dd>
                      {historyState.data.length}
                      <span className="stats__date">
                        dos últimos 30 dias corridos
                      </span>
                    </dd>
                  </div>
                </dl>
              ) : null}
              <details className="history-table">
                <summary>Ver os valores dia a dia</summary>
                <div className="table-scroll">
                  <table>
                    <caption>
                      Taxa diária de 1 {from} para {to} nos últimos 30 dias,
                      do dia mais recente para o mais antigo
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Data</th>
                        <th scope="col" className="num">
                          1 {from} =
                        </th>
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
                          <td className="num">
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

        <section className="panel rates" aria-labelledby="taxas-titulo">
          <div className="panel__head panel__head--stack">
            <h2 id="taxas-titulo">1 euro vale…</h2>
            <p className="rates__note">
              {ratesState.status === 'ready' ? (
                <>
                  Taxas de{' '}
                  <time dateTime={ratesState.data.date}>
                    {formatSourceDate(ratesState.data.date)}
                  </time>
                  .{' '}
                </>
              ) : null}
              Carrega numa linha para pores essa moeda como destino; a última
              coluna é a conta ao contrário, quanto vale 1 unidade em euros.
            </p>
          </div>
          {ratesState.status === 'loading' ? (
            <p className="status-line">
              <span className="spinner" aria-hidden="true" /> A obter as
              taxas…
            </p>
          ) : ratesState.status === 'error' ? (
            <p className="empty">
              Sem taxas para mostrar enquanto a fonte não responder.
            </p>
          ) : (
            <div className="table-scroll">
              <table className="rates-table">
                <caption className="visually-hidden">
                  Taxas de referência face ao euro. Cada moeda é um botão que a
                  define como destino da conversão.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Moeda</th>
                    <th scope="col" className="num">
                      1 € =
                    </th>
                    <th scope="col" className="num">
                      1 un. em €
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {CURRENCIES.filter(
                    (currency) => currency.code !== 'EUR',
                  ).map((currency) => {
                    const value = ratesState.data.rates[currency.code];
                    const selected = to === currency.code;
                    return (
                      <tr
                        key={currency.code}
                        className={selected ? 'is-selected' : undefined}
                      >
                        <th scope="row">
                          <button
                            type="button"
                            className="rates-table__button"
                            onClick={() => setTo(currency.code)}
                            aria-pressed={selected}
                            aria-label={`Converter para ${currency.name} (${currency.code})`}
                          >
                            <span className="rates-table__code">
                              {currency.code}
                            </span>
                            <span className="rates-table__name">
                              {currency.name}
                              {selected ? (
                                <span className="rates-table__dest">
                                  {' '}
                                  - destino
                                </span>
                              ) : null}
                            </span>
                          </button>
                        </th>
                        <td className="num">
                          {value === undefined ? 'sem taxa' : formatRate(value)}
                        </td>
                        <td className="num rates-table__inverse">
                          {value === undefined
                            ? '-'
                            : formatRate(1 / value)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <p>
          Isto não é uma casa de câmbio: são as taxas de referência que o BCE
          publica para fins informativos. Num banco, numa casa de câmbio ou
          num pagamento com cartão, a taxa aplicada é outra e pior - a
          diferença é a margem de quem faz a troca.
        </p>
        <p className="site-footer__data">
          Dados: <span className="mono">api.frankfurter.dev/v1</span>{' '}
          (Frankfurter, sem chave de API). Se a API falhar, a página mostra o
          erro em vez de inventar taxas.
        </p>
      </footer>
    </div>
  );
}

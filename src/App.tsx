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
import { LanguageToggle } from './components/LanguageToggle';
import { localeFor, messages, useLanguage, type Lang } from './lib/i18n';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; message: string };

const QUICK_AMOUNTS = [10, 50, 100, 500, 1000] as const;

function errorMessage(error: unknown, lang: Lang): string {
  return error instanceof Error ? error.message : messages[lang].unexpectedError;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export default function App() {
  const [lang, setLang] = useLanguage();
  const t = messages[lang];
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
    fetchLatestRates(controller.signal, lang)
      .then((data) => setRatesState({ status: 'ready', data }))
      .catch((error: unknown) => {
        if (!isAbort(error)) {
          setRatesState({ status: 'error', message: errorMessage(error, lang) });
        }
      });
    return () => controller.abort();
  }, [reloadCount, lang]);

  // Histórico de 30 dias do par selecionado.
  useEffect(() => {
    if (from === to) {
      setHistoryState({ status: 'ready', data: [] });
      return;
    }
    const controller = new AbortController();
    setHistoryState({ status: 'loading' });
    fetchHistory(from, to, controller.signal, lang)
      .then((data) => setHistoryState({ status: 'ready', data }))
      .catch((error: unknown) => {
        if (!isAbort(error)) {
          setHistoryState({ status: 'error', message: errorMessage(error, lang) });
        }
      });
    return () => controller.abort();
  }, [from, to, reloadCount, lang]);

  const amount = parseAmountInput(amountInput, lang);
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
              : [{ code: currency.code, name: currencyName(currency.code, lang), value }];
          },
        )
      : [];
  const stats =
    historyState.status === 'ready' ? historyStats(historyState.data) : null;

  return (
    <div className="page">
      <a className="skip-link" href="#conversor">
        {t.skip}
      </a>

      {/* Fita de cotações: cada valor é um botão que põe essa moeda
          como destino da conversão. */}
      <div className="ticker">
        <p className="ticker__stamp">
          {ratesState.status === 'ready' ? (
            <>
              1&nbsp;€, {t.bankShort}&nbsp;
              <time dateTime={ratesState.data.date}>
                {formatSourceDate(ratesState.data.date, lang)}
              </time>
            </>
          ) : ratesState.status === 'error' ? (
            t.tickerNoRates
          ) : (
            t.tickerLoading
          )}
        </p>
        {tickerItems.length > 0 ? (
          <ul
            className="ticker__list"
            aria-label={t.tickerLabel}
          >
            {tickerItems.map((item) => (
              <li key={item.code}>
                <button
                  type="button"
                  className="ticker__item"
                  onClick={() => setTo(item.code)}
                  aria-pressed={to === item.code}
                  aria-label={t.tickerItemLabel(item.name, item.code, formatRate(item.value, lang))}
                  title={t.tickerItemTitle(item.code)}
                >
                  <span className="ticker__pair">{item.code}</span>{' '}
                  <span className="ticker__value">{formatRate(item.value, lang)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <header className="site-header">
        <div className="site-header__brand">
          <p className="brand">{t.brand}</p>
          <p className="site-header__note">{t.headerNote}</p>
        </div>
        <div className="header-tools">
          <LanguageToggle lang={lang} label={t.language} onChange={setLang} />
          <div className="seal" aria-label={t.sealLabel}>
          {ratesState.status === 'ready' ? (
            <>
              <p className="seal__date">
                <time dateTime={ratesState.data.date}>
                  {formatSourceDate(ratesState.data.date, lang)}
                </time>
              </p>
              <p className="seal__note">{t.sealNote}</p>
            </>
          ) : ratesState.status === 'error' ? (
            <>
              <p className="seal__date">{t.sealNoRates}</p>
              <p className="seal__note">{t.sealNoRatesNote}</p>
            </>
          ) : (
            <>
              <p className="seal__date">{t.sealLoading}</p>
              <p className="seal__note">{t.sealLoadingNote}</p>
            </>
          )}
          </div>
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
            <h1 id="titulo">{t.deskTitle}</h1>
            <p className="panel__pair" aria-hidden="true">
              {from} → {to}
            </p>
          </div>
          <p className="converter__intro">{t.intro}</p>

          {ratesState.status === 'error' ? (
            <div className="alert" role="alert">
              <p>
                <strong>{t.ratesErrorTitle}</strong>{' '}
                {ratesState.message}
              </p>
              <p className="alert__note">{t.ratesErrorNote}</p>
              <button
                type="button"
                className="button"
                onClick={() => setReloadCount((count) => count + 1)}
              >
                {t.retry}
              </button>
            </div>
          ) : null}

          <div className="field field--amount">
            <label htmlFor="montante">{t.amountLabel}</label>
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
              placeholder={t.amountPlaceholder}
            />
            {amountInvalid ? (
              <p id="montante-erro" className="field__error" role="alert">
                {t.amountError}
              </p>
            ) : (
              <p id="montante-ajuda" className="field__hint">
                {t.amountHint}
              </p>
            )}
            <p className="quick-amounts">
              <span className="quick-amounts__label">{t.fillWith}</span>
              {QUICK_AMOUNTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className="quick-amounts__button"
                  onClick={() => handleQuickAmount(value)}
                  aria-pressed={amount === value}
                >
                  {new Intl.NumberFormat(localeFor(lang)).format(value)}
                </button>
              ))}
            </p>
          </div>

          <div className="converter__pair">
            <div className="field">
              <label htmlFor="de">{t.fromLabel}</label>
              <select
                id="de"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              >
                {CURRENCIES.map((currency) => (
                  <option key={currency.code} value={currency.code}>
                    {currency.code} - {currencyName(currency.code, lang)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="swap"
              onClick={handleSwap}
              aria-label={t.swapLabel(currencyName(from, lang), currencyName(to, lang))}
            >
              <span aria-hidden="true">⇄</span> {t.swap}
            </button>

            <div className="field">
              <label htmlFor="para">{t.toLabel}</label>
              <select
                id="para"
                value={to}
                onChange={(event) => setTo(event.target.value)}
              >
                {CURRENCIES.map((currency) => (
                  <option key={currency.code} value={currency.code}>
                    {currency.code} - {currencyName(currency.code, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="result" aria-live="polite">
            {ratesState.status === 'loading' ? (
              <p className="result__status">
                <span className="spinner" aria-hidden="true" /> {t.resultLoading}
              </p>
            ) : ratesState.status === 'ready' && amount !== null && result !== null ? (
              <>
                <div className="result__main">
                  <p className="result__from">
                    {t.resultWorth(formatCurrency(amount, from, lang))}
                  </p>
                  <p className="result__value" key={formatCurrency(result, to, lang)}>{formatCurrency(result, to, lang)}</p>
                </div>
                <dl className="result__detail">
                  {rate !== null ? (
                    <div>
                      <dt>{t.rateUsed}</dt>
                      <dd>
                        1 {from} = {formatRate(rate, lang)} {to}
                      </dd>
                    </div>
                  ) : null}
                  {inverseRate !== null ? (
                    <div>
                      <dt>{t.rateBack}</dt>
                      <dd>
                        1 {to} = {formatRate(inverseRate, lang)} {from}
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <dt>{t.rateDate}</dt>
                    <dd>
                      <time dateTime={ratesState.data.date}>
                        {formatSourceDate(ratesState.data.date, lang)}
                      </time>
                    </dd>
                  </div>
                  <div>
                    <dt>{t.bankMargin}</dt>
                    <dd>{t.notIncluded}</dd>
                  </div>
                </dl>
              </>
            ) : ratesState.status === 'ready' ? (
              <p className="result__status">{t.resultEmpty}</p>
            ) : (
              <p className="result__status">{t.resultNoRates}</p>
            )}
          </div>

          {ratesState.status === 'ready' ? (
            <p className="source">
              {t.sourceNote}{' '}
              <button
                type="button"
                className="link-button"
                onClick={() => setReloadCount((count) => count + 1)}
              >
                {t.askAgain}
              </button>{' '}
              {t.askAgainNote}
            </p>
          ) : null}
        </section>

        <section
          className="panel history"
          aria-labelledby="historico-titulo"
          aria-busy={historyState.status === 'loading'}
        >
          <div className="panel__head">
            <h2 id="historico-titulo">{t.historyTitle(from, to)}</h2>
            {stats ? (
              <p className="history__last">
                {formatRate(stats.last.rate, lang)} {to}{' '}
                <span
                  className={
                    stats.changePercent >= 0
                      ? 'history__change history__change--up'
                      : 'history__change history__change--down'
                  }
                >
                  {stats.changePercent >= 0 ? '▲ +' : '▼ -'}
                  {formatPercent(Math.abs(stats.changePercent), lang)}%
                </span>
              </p>
            ) : null}
          </div>

          {from === to ? (
            <p className="empty">{t.historySameCurrency}</p>
          ) : historyState.status === 'loading' ? (
            <p className="status-line">
              <span className="spinner" aria-hidden="true" />{' '}
              {t.historyLoading(from, to)}
            </p>
          ) : historyState.status === 'error' ? (
            <div className="alert" role="alert">
              <p>
                <strong>{t.historyErrorTitle}</strong> {historyState.message}
              </p>
              <button
                type="button"
                className="button"
                onClick={() => setReloadCount((count) => count + 1)}
              >
                {t.retry}
              </button>
            </div>
          ) : historyState.data.length === 0 ? (
            <p className="empty">{t.historyEmpty}</p>
          ) : (
            <>
              <HistoryChart lang={lang} from={from} to={to} points={historyState.data} />
              {stats ? (
                <dl className="stats">
                  <div>
                    <dt>{t.statsMin}</dt>
                    <dd>
                      {formatRate(stats.min.rate, lang)} {to}
                      <span className="stats__date">
                        {formatSourceDate(stats.min.date, lang)}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>{t.statsMax}</dt>
                    <dd>
                      {formatRate(stats.max.rate, lang)} {to}
                      <span className="stats__date">
                        {formatSourceDate(stats.max.date, lang)}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>{t.statsChange}</dt>
                    <dd
                      className={
                        stats.changePercent >= 0 ? 'stats__up' : 'stats__down'
                      }
                    >
                      {stats.changePercent >= 0 ? '+' : '-'}
                      {formatPercent(Math.abs(stats.changePercent), lang)}%
                    </dd>
                  </div>
                  <div>
                    <dt>{t.statsDays}</dt>
                    <dd>
                      {historyState.data.length}
                      <span className="stats__date">{t.statsDaysNote}</span>
                    </dd>
                  </div>
                </dl>
              ) : null}
              <details className="history-table">
                <summary>{t.tableSummary}</summary>
                <div className="table-scroll">
                  <table>
                    <caption>{t.tableCaption(from, to)}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t.tableDate}</th>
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
                              {formatSourceDate(point.date, lang)}
                            </time>
                          </th>
                          <td className="num">
                            {formatRate(point.rate, lang)} {to}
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
            <h2 id="taxas-titulo">{t.ratesTitle}</h2>
            <p className="rates__note">
              {ratesState.status === 'ready' ? (
                <>{t.ratesOf(formatSourceDate(ratesState.data.date, lang))}</>
              ) : null}
              {t.ratesNote}
            </p>
          </div>
          {ratesState.status === 'loading' ? (
            <p className="status-line">
              <span className="spinner" aria-hidden="true" /> {t.ratesLoading}
            </p>
          ) : ratesState.status === 'error' ? (
            <p className="empty">{t.ratesEmpty}</p>
          ) : (
            <div className="table-scroll">
              <table className="rates-table">
                <caption className="visually-hidden">{t.ratesCaption}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.ratesCurrency}</th>
                    <th scope="col" className="num">
                      1 € =
                    </th>
                    <th scope="col" className="num">
                      {t.ratesInverse}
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
                            aria-label={t.convertTo(currencyName(currency.code, lang), currency.code)}
                          >
                            <span className="rates-table__code">
                              {currency.code}
                            </span>
                            <span className="rates-table__name">
                              {currencyName(currency.code, lang)}
                              {selected ? (
                                <span className="rates-table__dest">{t.destination}</span>
                              ) : null}
                            </span>
                          </button>
                        </th>
                        <td className="num">
                          {value === undefined ? t.noRate : formatRate(value, lang)}
                        </td>
                        <td className="num rates-table__inverse">
                          {value === undefined
                            ? '-'
                            : formatRate(1 / value, lang)}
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
        <p>{t.footerNote}</p>
        <p className="site-footer__data">
          {t.footerDataBefore}
          <span className="mono">api.frankfurter.dev/v1</span>
          {t.footerDataAfter}
        </p>
      </footer>
    </div>
  );
}

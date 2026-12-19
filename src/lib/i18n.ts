import { useEffect, useState } from 'react';

/**
 * i18n real PT/EN sem biblioteca: dicionários tipados (o EN tem de ter
 * exatamente as mesmas chaves do PT), idioma inicial por ?lang= na URL,
 * depois localStorage, depois pt-PT por defeito. A escolha persiste em
 * localStorage e reflete-se na URL (?lang=en / ?lang=pt) para links e
 * screenshots partilháveis.
 */

export type Lang = 'pt' | 'en';

export const LANG_STORAGE_KEY = 'conversor-moeda-lang';

export function localeFor(lang: Lang): string {
  return lang === 'en' ? 'en-GB' : 'pt-PT';
}

function normalizeLang(value: string | null | undefined): Lang | null {
  if (!value) return null;
  const lower = value.toLowerCase();
  if (lower === 'en' || lower.startsWith('en-')) return 'en';
  if (lower === 'pt' || lower.startsWith('pt-')) return 'pt';
  return null;
}

/** ?lang= manda, depois o guardado, depois pt-PT. */
export function resolveLang(search: string, stored: string | null): Lang {
  const fromUrl = normalizeLang(new URLSearchParams(search).get('lang'));
  if (fromUrl) return fromUrl;
  return normalizeLang(stored) ?? 'pt';
}

function storedLang(): string | null {
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Estado do idioma + efeitos no documento: <html lang>, título, meta
 * description e persistência. A URL só é reescrita numa troca explícita,
 * para não sujar o endereço limpo de quem abre sem ?lang=.
 */
export function useLanguage(): [Lang, (next: Lang) => void] {
  const [lang, setLangState] = useState<Lang>(() =>
    resolveLang(window.location.search, storedLang()),
  );

  useEffect(() => {
    const t = messages[lang];
    document.documentElement.lang = localeFor(lang);
    document.title = t.documentTitle;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', t.metaDescription);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Sem localStorage (modo privado restrito) o idioma vive no estado.
    }
  }, [lang]);

  function setLang(next: Lang) {
    setLangState(next);
    const url = new URL(window.location.href);
    url.searchParams.set('lang', next);
    window.history.replaceState(null, '', url);
  }

  return [lang, setLang];
}

const pt = {
  documentTitle: 'O Câmbio - Conversor de Moeda',
  metaDescription:
    'Conversor de moeda em português europeu, com base EUR e taxas de referência diárias do Banco Central Europeu via Frankfurter.',
  language: 'Idioma',
  skip: 'Saltar para o conversor',
  bankShort: 'BCE',
  tickerNoRates: 'Sem cotações - a fonte não respondeu',
  tickerLoading: 'A pedir as cotações ao BCE…',
  tickerLabel: 'Cotações face ao euro. Carrega numa moeda para a usares como destino.',
  tickerItemLabel: (name: string, code: string, rate: string) =>
    `Converter para ${name} (${code}): 1 euro vale ${rate}`,
  tickerItemTitle: (code: string) => `Converter para ${code}`,
  brand: 'O Câmbio',
  headerNote:
    'Conversor de moeda com as taxas de referência do Banco Central Europeu, via Frankfurter. Sem conta e sem chave de API.',
  sealLabel: 'Data e origem das taxas',
  sealNote:
    'Taxa de referência do BCE dessa data. O BCE publica em dias úteis, por isso ao fim de semana a data fica a de sexta-feira.',
  sealNoRates: 'Sem taxas',
  sealNoRatesNote: 'A fonte não respondeu. Sem taxa da fonte, não há conversão.',
  sealLoading: 'A carregar…',
  sealLoadingNote: 'A pedir as taxas mais recentes.',
  deskTitle: 'Mesa de câmbio',
  intro:
    'A conta usa a taxa de referência do BCE, não a do teu banco: serve para saberes quanto vale antes de pagares ou trocares, sabendo que a margem de quem troca ainda vai sair daqui.',
  ratesErrorTitle: 'Não foi possível obter as taxas.',
  ratesErrorNote:
    'Sem resposta da fonte não mostramos nenhuma conversão - mais vale um erro claro do que um número inventado.',
  retry: 'Tentar novamente',
  amountLabel: 'Montante a converter',
  amountPlaceholder: 'Ex.: 100 ou 1.234,56',
  amountError: 'Escreve um montante válido, por exemplo 100 ou 12,50.',
  amountHint: 'Vírgula ou ponto decimal, tanto faz: 12,50 e 12.50 dão o mesmo.',
  fillWith: 'Preencher com',
  fromLabel: 'Moeda que tens',
  toLabel: 'Moeda que queres',
  swap: 'inverter',
  swapLabel: (fromName: string, toName: string) =>
    `Inverter moedas: passar de ${fromName} para ${toName} a ${toName} para ${fromName}`,
  resultLoading: 'A obter as taxas mais recentes…',
  resultWorth: (amount: string) => `${amount} valem`,
  rateUsed: 'Taxa usada',
  rateBack: 'Na volta',
  rateDate: 'Data da taxa',
  bankMargin: 'Margem bancária',
  notIncluded: 'Não incluída',
  resultEmpty: 'Escreve um montante para veres a conversão.',
  resultNoRates: 'Sem taxas, sem resultado. Tenta novamente acima.',
  sourceNote: 'Fonte: Frankfurter, com os dados do Banco Central Europeu.',
  askAgain: 'Pedir outra vez',
  askAgainNote: '- só muda alguma coisa se o BCE já tiver publicado taxas novas.',
  historyTitle: (from: string, to: string) => `${from}/${to} nos últimos 30 dias`,
  historySameCurrency:
    'Com a mesma moeda dos dois lados a taxa é sempre 1. Escolhe duas moedas diferentes para veres o histórico.',
  historyLoading: (from: string, to: string) => `A carregar o histórico de ${from}/${to}…`,
  historyErrorTitle: 'Histórico indisponível.',
  historyEmpty: 'A fonte não devolveu valores para este par nos últimos 30 dias.',
  statsMin: 'Mínimo',
  statsMax: 'Máximo',
  statsChange: 'Variação em 30 dias',
  statsDays: 'Dias com taxa publicada',
  statsDaysNote: 'dos últimos 30 dias corridos',
  tableSummary: 'Ver os valores dia a dia',
  tableCaption: (from: string, to: string) =>
    `Taxa diária de 1 ${from} para ${to} nos últimos 30 dias, do dia mais recente para o mais antigo`,
  tableDate: 'Data',
  ratesTitle: '1 euro vale…',
  ratesOf: (date: string) => `Taxas de ${date}. `,
  ratesNote:
    'Carrega numa linha para pores essa moeda como destino; a última coluna é a conta ao contrário, quanto vale 1 unidade em euros.',
  ratesLoading: 'A obter as taxas…',
  ratesEmpty: 'Sem taxas para mostrar enquanto a fonte não responder.',
  ratesCaption:
    'Taxas de referência face ao euro. Cada moeda é um botão que a define como destino da conversão.',
  ratesCurrency: 'Moeda',
  ratesInverse: '1 un. em €',
  convertTo: (name: string, code: string) => `Converter para ${name} (${code})`,
  destination: ' - destino',
  noRate: 'sem taxa',
  footerNote:
    'Isto não é uma casa de câmbio: são as taxas de referência que o BCE publica para fins informativos. Num banco, numa casa de câmbio ou num pagamento com cartão, a taxa aplicada é outra e pior - a diferença é a margem de quem faz a troca.',
  footerDataBefore: 'Dados: ',
  footerDataAfter:
    ' (Frankfurter, sem chave de API). Se a API falhar, a página mostra o erro em vez de inventar taxas.',
  unexpectedError: 'Ocorreu um erro inesperado ao obter as taxas.',
  chartSummary: (
    from: string,
    to: string,
    direction: string,
    percent: string,
    first: string,
    last: string,
    min: string,
    max: string,
  ) =>
    `Gráfico da taxa de 1 ${from} para ${to} nos últimos 30 dias. A taxa ${direction} ${percent}% no período, de ${first} para ${last}. Mínimo de ${min} e máximo de ${max}.`,
  chartRose: 'subiu',
  chartFell: 'desceu',
  chartFlat: 'manteve-se',
  chartAxisTitle: (from: string, to: string) => `1 ${from} em ${to}`,
  chartMax: 'máx.',
  chartMin: 'mín.',
  chartCaption: (first: string, to: string, firstDate: string, last: string, lastDate: string) =>
    `Começou a ${first} ${to} em ${firstDate} e fechou a ${last} ${to} em ${lastDate} (`,
  chartCaptionNote:
    '). Só entram dias com publicação do BCE - fins de semana e feriados não têm taxa nova.',
  apiNoConnection:
    'Não foi possível contactar a API de taxas. Verifica a ligação à internet e tenta novamente.',
  apiHttpError: (status: number) =>
    `A API de taxas respondeu com erro (HTTP ${status}). Tenta novamente daqui a pouco.`,
  apiUnreadable: 'A API de taxas devolveu uma resposta ilegível.',
  parseUnexpected: 'Resposta da API em formato inesperado.',
  parseMissing: 'Resposta da API sem base, data ou taxas.',
  parseBadDate: 'A API devolveu uma data inválida.',
  parseNoRates: 'A API não devolveu nenhuma taxa válida.',
  parseHistoryUnexpected: 'Resposta de histórico em formato inesperado.',
};

export type Messages = typeof pt;

const en: Messages = {
  documentTitle: 'Currency Converter - ECB reference rates',
  metaDescription:
    'Currency converter in English, based on the euro with daily European Central Bank reference rates via Frankfurter.',
  language: 'Language',
  skip: 'Skip to the converter',
  bankShort: 'ECB',
  tickerNoRates: 'No rates - the source did not respond',
  tickerLoading: 'Asking the ECB for the rates…',
  tickerLabel: 'Rates against the euro. Select a currency to use it as the destination.',
  tickerItemLabel: (name, code, rate) =>
    `Convert to ${name} (${code}): 1 euro is worth ${rate}`,
  tickerItemTitle: (code) => `Convert to ${code}`,
  brand: 'Currency Converter',
  headerNote:
    'Currency converter with European Central Bank reference rates, via Frankfurter. No account and no API key.',
  sealLabel: 'Date and origin of the rates',
  sealNote:
    'ECB reference rate for that date. The ECB publishes on working days, so at the weekend the date stays on Friday.',
  sealNoRates: 'No rates',
  sealNoRatesNote: 'The source did not respond. Without a rate from the source, there is no conversion.',
  sealLoading: 'Loading…',
  sealLoadingNote: 'Asking for the latest rates.',
  deskTitle: 'Exchange desk',
  intro:
    'The maths uses the ECB reference rate, not your bank\u2019s: it tells you what it is worth before you pay or exchange, knowing that the margin of whoever exchanges it still comes out of this.',
  ratesErrorTitle: 'Could not obtain the rates.',
  ratesErrorNote:
    'Without a response from the source we show no conversion - a clear error is better than an invented number.',
  retry: 'Try again',
  amountLabel: 'Amount to convert',
  amountPlaceholder: 'E.g. 100 or 1,234.56',
  amountError: 'Enter a valid amount, for example 100 or 12.50.',
  amountHint: 'Comma or decimal point, either works: 12,50 and 12.50 give the same.',
  fillWith: 'Fill with',
  fromLabel: 'Currency you have',
  toLabel: 'Currency you want',
  swap: 'swap',
  swapLabel: (fromName, toName) =>
    `Swap currencies: go from ${fromName} to ${toName} to ${toName} to ${fromName}`,
  resultLoading: 'Getting the latest rates…',
  resultWorth: (amount) => `${amount} is worth`,
  rateUsed: 'Rate used',
  rateBack: 'The way back',
  rateDate: 'Rate date',
  bankMargin: 'Bank margin',
  notIncluded: 'Not included',
  resultEmpty: 'Enter an amount to see the conversion.',
  resultNoRates: 'No rates, no result. Try again above.',
  sourceNote: 'Source: Frankfurter, with European Central Bank data.',
  askAgain: 'Ask again',
  askAgainNote: '- it only changes anything if the ECB has already published new rates.',
  historyTitle: (from, to) => `${from}/${to} over the last 30 days`,
  historySameCurrency:
    'With the same currency on both sides the rate is always 1. Choose two different currencies to see the history.',
  historyLoading: (from, to) => `Loading the ${from}/${to} history…`,
  historyErrorTitle: 'History unavailable.',
  historyEmpty: 'The source returned no values for this pair over the last 30 days.',
  statsMin: 'Minimum',
  statsMax: 'Maximum',
  statsChange: 'Change over 30 days',
  statsDays: 'Days with a published rate',
  statsDaysNote: 'of the last 30 calendar days',
  tableSummary: 'See the values day by day',
  tableCaption: (from, to) =>
    `Daily rate of 1 ${from} to ${to} over the last 30 days, from the most recent day to the oldest`,
  tableDate: 'Date',
  ratesTitle: '1 euro is worth…',
  ratesOf: (date) => `Rates from ${date}. `,
  ratesNote:
    'Select a row to make that currency the destination; the last column is the reverse maths, what 1 unit is worth in euros.',
  ratesLoading: 'Getting the rates…',
  ratesEmpty: 'No rates to show while the source does not respond.',
  ratesCaption:
    'Reference rates against the euro. Each currency is a button that sets it as the conversion destination.',
  ratesCurrency: 'Currency',
  ratesInverse: '1 unit in €',
  convertTo: (name, code) => `Convert to ${name} (${code})`,
  destination: ' - destination',
  noRate: 'no rate',
  footerNote:
    'This is not a bureau de change: these are the reference rates the ECB publishes for information. At a bank, a bureau de change or a card payment, the rate applied is different and worse - the difference is the margin of whoever makes the exchange.',
  footerDataBefore: 'Data: ',
  footerDataAfter:
    ' (Frankfurter, no API key). If the API fails, the page shows the error instead of inventing rates.',
  unexpectedError: 'An unexpected error occurred while getting the rates.',
  chartSummary: (from, to, direction, percent, first, last, min, max) =>
    `Chart of the rate of 1 ${from} to ${to} over the last 30 days. The rate ${direction} ${percent}% over the period, from ${first} to ${last}. Minimum of ${min} and maximum of ${max}.`,
  chartRose: 'rose',
  chartFell: 'fell',
  chartFlat: 'stayed flat',
  chartAxisTitle: (from, to) => `1 ${from} in ${to}`,
  chartMax: 'max',
  chartMin: 'min',
  chartCaption: (first, to, firstDate, last, lastDate) =>
    `It started at ${first} ${to} on ${firstDate} and closed at ${last} ${to} on ${lastDate} (`,
  chartCaptionNote:
    '). Only days with an ECB publication are included - weekends and holidays have no new rate.',
  apiNoConnection:
    'Could not contact the rates API. Check your internet connection and try again.',
  apiHttpError: (status) =>
    `The rates API replied with an error (HTTP ${status}). Try again in a little while.`,
  apiUnreadable: 'The rates API returned an unreadable response.',
  parseUnexpected: 'API response in an unexpected format.',
  parseMissing: 'API response without base, date or rates.',
  parseBadDate: 'The API returned an invalid date.',
  parseNoRates: 'The API returned no valid rate.',
  parseHistoryUnexpected: 'History response in an unexpected format.',
};

export const messages: Record<Lang, Messages> = { pt, en };

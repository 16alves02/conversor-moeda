import { describe, expect, it } from 'vitest';
import {
  currencyName,
  formatCurrency,
  formatPercent,
  formatRate,
  formatSourceDate,
  parseAmountInput,
} from './currency';
import { messages, resolveLang } from './i18n';

describe('resolveLang', () => {
  it('?lang= manda sobre o guardado', () => {
    expect(resolveLang('?lang=en', 'pt')).toBe('en');
    expect(resolveLang('?lang=pt', 'en')).toBe('pt');
    expect(resolveLang('?lang=en-GB', null)).toBe('en');
  });

  it('sem URL usa o guardado e por defeito pt-PT', () => {
    expect(resolveLang('', 'en')).toBe('en');
    expect(resolveLang('', null)).toBe('pt');
    expect(resolveLang('?lang=fr', null)).toBe('pt');
  });
});

describe('traduções EN', () => {
  it('nome, título e fonte ECB em inglês', () => {
    expect(messages.en.brand).toBe('Currency Converter');
    expect(messages.en.documentTitle).toContain('Currency Converter');
    expect(messages.en.bankShort).toBe('ECB');
    expect(messages.pt.bankShort).toBe('BCE');
  });

  it('nomes de moedas em inglês', () => {
    expect(currencyName('USD', 'en')).toBe('US dollar');
    expect(currencyName('GBP', 'en')).toBe('Pound sterling');
    expect(currencyName('BRL', 'en')).toBe('Brazilian real');
    expect(currencyName('USD')).toBe('Dólar dos Estados Unidos');
  });

  it('números e datas com locale en-GB', () => {
    expect(formatRate(1.0704, 'en')).toBe('1.0704');
    expect(formatPercent(2.6, 'en')).toBe('2.60');
    expect(formatSourceDate('2026-12-18', 'en')).toBe('18 December 2026');
    expect(formatCurrency(1234.56, 'EUR', 'en')).toContain('1,234.56');
    expect(formatRate(1.0704)).toBe('1,0704');
  });

  it('montante em formato inglês', () => {
    expect(parseAmountInput('1,234.56', 'en')).toBe(1234.56);
    expect(parseAmountInput('1,234', 'en')).toBe(1234);
    expect(parseAmountInput('12.50', 'en')).toBe(12.5);
    expect(parseAmountInput('1.234,56')).toBe(1234.56);
  });
});

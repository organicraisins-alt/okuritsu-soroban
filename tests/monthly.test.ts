import { describe, expect, it } from 'vitest';
import { incomeAmounts, unitPrices } from '../src/data/amounts';
import { relatedPages } from '../src/data/related';
import { standardOptions } from '../src/lib/tax/content';
import { invoice } from '../src/lib/tax/invoice';
import {
  consumptionRows,
  consumptionTax,
  requiredSales,
  reverseTargets,
  takeHomeWithConsumptionTax,
  unitPriceSummary,
} from '../src/lib/tax/monthly';
import { sole } from '../src/lib/tax/sole';
import { unitPriceCopy } from '../src/lib/content/unit-copy';
import {
  parseReverse,
  renderReverse,
  reverseDefaults,
  serializeReverse,
} from '../src/lib/tools/gyakusan';
import { ogImagePath } from '../config/site.mjs';

describe('消費税込みの手取り', () => {
  it('売上1,000万円の納税額は2割・3割・簡易50%・本則で決まる', () => {
    const tax = (m: Parameters<typeof consumptionTax>[2]) =>
      consumptionTax(10_000_000, 2_200_000, m);
    expect(tax('2割特例')).toBe(200_000);
    expect(tax('3割特例')).toBe(300_000);
    expect(tax('簡易課税')).toBe(500_000);
    expect(tax('本則課税')).toBe(800_000);
  });
  it('税別契約は受け取った消費税を収入、納税額を経費に入れる', () => {
    const r = takeHomeWithConsumptionTax(7_200_000, 720_000, {
      method: '3割特例',
      pricing: 'separate',
    });
    expect(r.received).toBe(7_920_000);
    expect(r.tax).toBe(216_000);
    expect(r.result).toEqual(sole(7_920_000, 936_000, standardOptions));
  });
  it('税込契約は売上を1.1で割って納税額を出す', () => {
    const r = takeHomeWithConsumptionTax(7_700_000, 770_000, {
      method: '2割特例',
      pricing: 'included',
    });
    expect(r.received).toBe(7_700_000);
    expect(r.tax).toBe(140_000);
  });
  it('税込契約の手取りは免税より少なく、税別契約より少ない', () => {
    for (const unit of unitPrices) {
      const m = unitPriceSummary(unit);
      for (const row of m.consumption) {
        expect(row.included.result.total).toBeLessThan(m.result.total);
        expect(row.separate.result.total).toBeGreaterThan(
          row.included.result.total,
        );
      }
    }
  });
  it('3割特例と簡易課税の有利不利は業種で入れ替わる', () => {
    const at = (deem: number) => {
      const methods = invoice({
        sales: 8_000_000,
        buy: 0,
        b2b: 1,
        deem,
        taxYear: 2027,
        baseBand: 'under1000',
        registeredFromExempt: true,
      }).methods;
      const three = methods.find((m) => m.k === '3割特例')!,
        simple = methods.find((m) => m.k === '簡易課税')!;
      expect(three.ok && simple.ok).toBe(true);
      return Math.sign(three.amt - simple.amt);
    };
    expect([0.9, 0.8, 0.7, 0.6, 0.5, 0.4].map(at)).toEqual([
      1, 1, 0, -1, -1, -1,
    ]);
  });
});

describe('月単価ページ', () => {
  it('手取りツールと同じ計算で、年間売上は単価の12倍', () => {
    const m = unitPriceSummary(60);
    expect(m.sales).toBe(7_200_000);
    expect(m.expenses).toBe(720_000);
    expect(m.result).toEqual(sole(7_200_000, 720_000, standardOptions));
    expect(m.byMonths[0]!.result).toEqual(m.result);
    expect(m.byRatio[1]!.result).toEqual(m.result);
  });
  it('年間売上1,000万円超の案内は単価90万円から', () => {
    expect(unitPrices.filter((u) => unitPriceSummary(u).overLimit)).toEqual([
      90, 100, 110, 120,
    ]);
  });
  it('titleとdescriptionは重複せず、長すぎない', () => {
    const copies = unitPrices.map((u) => unitPriceCopy(u, unitPriceSummary(u)));
    expect(new Set(copies.map((c) => c.title)).size).toBe(unitPrices.length);
    expect(new Set(copies.map((c) => c.description)).size).toBe(
      unitPrices.length,
    );
    for (const c of copies)
      expect(c.description.length).toBeLessThanOrEqual(120);
  });
  it('関連リンクは実在する単価・利益ページだけで、自己リンクと重複がない', () => {
    const allowed = new Set([
      ...unitPrices.map((u) => `/tanka/${u}/`),
      ...incomeAmounts.map((a) => `/nenshu/${a}/`),
      '/guide/shouhizei/',
      '/okuritsu/',
    ]);
    for (const unit of unitPrices) {
      const hrefs = relatedPages(`/tanka/${unit}/`).map((x) => x.href);
      expect(hrefs).not.toContain(`/tanka/${unit}/`);
      expect(new Set(hrefs).size).toBe(hrefs.length);
      expect(hrefs.every((h) => allowed.has(h))).toBe(true);
    }
    expect(ogImagePath('/tanka/60/')).toBe('/og/tanka-60.png');
  });
});

describe('手取りからの逆算', () => {
  it('必要売上は目標に届き、1,000円少ないと届かない', () => {
    for (const take of reverseTargets)
      for (const expenseRatio of [0, 0.1, 0.5])
        for (const method of [undefined, '3割特例', '簡易課税'] as const) {
          const monthly = take * 10_000;
          const r = requiredSales({ monthly, expenseRatio, method });
          expect(r.result.total).toBeGreaterThanOrEqual(monthly * 12);
          const less = r.sales - 1000,
            expenses = Math.round(less * expenseRatio);
          const lower = method
            ? takeHomeWithConsumptionTax(less, expenses, {
                method,
                pricing: 'separate',
              }).result
            : sole(less, expenses, standardOptions);
          expect(lower.total).toBeLessThan(monthly * 12);
        }
  });
  it('範囲外は計算しない', () => {
    expect(() => requiredSales({ monthly: 0, expenseRatio: 0 })).toThrow();
    expect(() =>
      requiredSales({ monthly: 300_000, expenseRatio: 0.95 }),
    ).toThrow();
    expect(() =>
      requiredSales({ monthly: 3_000_001, expenseRatio: 0 }),
    ).toThrow();
  });
  it('共有URLを復元し、不正な値を拒否して本文へ出さない', () => {
    const s = { ...reverseDefaults, take: 45, tax: '3wari' as const };
    expect(parseReverse(serializeReverse(s))).toEqual({ state: s, errors: [] });
    for (const q of [
      'take=<b>',
      'take=0',
      'take=301',
      'rate=91',
      'tax=toString',
      'blue=5',
    ]) {
      const { errors } = parseReverse(new URLSearchParams(q));
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.join('')).not.toContain('<');
    }
  });
  it('最大の条件でも表示できる', () => {
    expect(
      renderReverse({ ...reverseDefaults, take: 300, rate: 90, blue: 0 }),
    ).toContain('data-reverse-total');
  });
});
it('消費税の行は3つの納め方を同じ順で返す', () => {
  expect(consumptionRows(8_000_000, 800_000).map((x) => x.method)).toEqual([
    '2割特例',
    '3割特例',
    '簡易課税',
  ]);
});

/** Monthly unit price, consumption tax and reverse calculations.
 * Amounts come only from sole() and invoice(); no tax rule is duplicated here. */
import { P } from './params';
import { invoice } from './invoice';
import { sole, type SoleOptions, type SoleResult } from './sole';
import { standardOptions } from './content';
import { assertFinite } from './format';

export const UNIT_EXPENSE_RATIO = 0.1;
/** Deemed purchase rate for services (5th category). */
export const SERVICE_DEEM = 0.5;
export type TaxMethod = '2割特例' | '3割特例' | '簡易課税' | '本則課税';
/** separate: the unit price plus 10%; included: the unit price already contains the tax. */
export type Pricing = 'separate' | 'included';
export interface ConsumptionOptions {
  method: TaxMethod;
  pricing: Pricing;
  deem?: number;
}
/** A year in which the method exists, so that invoice() judges its eligibility. */
const yearFor = (method: TaxMethod) =>
  method === '3割特例' ? P.invoice.specialYears[0]! : 2026;

/** Consumption tax on tax-exclusive sales. Expenses are tax-inclusive and all taxable at 10%. */
export function consumptionTax(
  netSales: number,
  expenses: number,
  method: TaxMethod,
  deem = SERVICE_DEEM,
): number {
  return invoice({
    sales: netSales,
    buy: expenses / (1 + P.invoice.taxRate),
    b2b: 1,
    deem,
    taxYear: yearFor(method),
    baseBand: 'under1000',
    registeredFromExempt: true,
  }).methods.find((m) => m.k === method)!.amt;
}
export interface ConsumptionResult {
  received: number;
  tax: number;
  result: SoleResult;
}
/** Tax-inclusive bookkeeping: received tax is income and the tax paid is an expense. */
export function takeHomeWithConsumptionTax(
  price: number,
  expenses: number,
  c: ConsumptionOptions,
  options: SoleOptions = standardOptions,
): ConsumptionResult {
  assertFinite(price, expenses);
  const gross = 1 + P.invoice.taxRate;
  const net = c.pricing === 'separate' ? price : price / gross;
  const received = c.pricing === 'separate' ? Math.round(price * gross) : price;
  const tax = consumptionTax(net, expenses, c.method, c.deem);
  return { received, tax, result: sole(received, expenses + tax, options) };
}
export const consumptionCases: {
  method: TaxMethod;
  label: string;
  period: string;
}[] = [
  { method: '2割特例', label: '2割特例', period: '2026年分まで' },
  { method: '3割特例', label: '3割特例', period: '2027・2028年分' },
  {
    method: '簡易課税',
    label: '簡易課税（サービス業）',
    period: '事前の届出が必要',
  },
];
export function consumptionRows(
  price: number,
  expenses: number,
  options: SoleOptions = standardOptions,
) {
  return consumptionCases.map((c) => ({
    ...c,
    separate: takeHomeWithConsumptionTax(
      price,
      expenses,
      { method: c.method, pricing: 'separate' },
      options,
    ),
    included: takeHomeWithConsumptionTax(
      price,
      expenses,
      { method: c.method, pricing: 'included' },
      options,
    ),
  }));
}
export function unitPriceSummary(unit: number) {
  assertFinite(unit);
  if (unit <= 0) throw new RangeError('単価は正の数値を指定してください。');
  const monthly = unit * 10000,
    sales = monthly * 12,
    expenses = Math.round(sales * UNIT_EXPENSE_RATIO);
  const at = (months: number, ratio: number) =>
    sole(
      monthly * months,
      Math.round(monthly * months * ratio),
      standardOptions,
    );
  return {
    monthly,
    sales,
    expenses,
    result: sole(sales, expenses, standardOptions),
    byMonths: [12, 11, 10, 9].map((months) => ({
      months,
      sales: monthly * months,
      result: at(months, UNIT_EXPENSE_RATIO),
    })),
    byRatio: [0, 0.1, 0.2, 0.3].map((ratio) => ({
      ratio,
      expenses: Math.round(sales * ratio),
      result: at(12, ratio),
    })),
    consumption: consumptionRows(sales, expenses),
    /** From the third year, the base-period sales are above the exemption limit. */
    overLimit: sales > P.invoice.specialLimit,
  };
}

export const REVERSE_MAX_MONTHLY = 3_000_000;
export interface ReverseInput {
  /** Desired take-home per month in yen. */
  monthly: number;
  expenseRatio: number;
  options?: SoleOptions;
  /** Omitted: no consumption tax is charged or paid. */
  method?: TaxMethod;
}
/** Smallest annual sales (tax-exclusive, 1,000-yen unit) reaching the desired take-home.
 * A coarse ascending scan is used because the basic deduction creates steps in the total. */
export function requiredSales({
  monthly,
  expenseRatio,
  options = standardOptions,
  method,
}: ReverseInput) {
  assertFinite(monthly, expenseRatio);
  if (monthly <= 0 || monthly > REVERSE_MAX_MONTHLY)
    throw new RangeError('手取りは1円以上、月300万円以下で指定してください。');
  if (expenseRatio < 0 || expenseRatio > 0.9)
    throw new RangeError('経費率は0〜90%で指定してください。');
  const target = monthly * 12;
  const evaluate = (sales: number) => {
    const expenses = Math.round(sales * expenseRatio);
    const c = method
      ? takeHomeWithConsumptionTax(
          sales,
          expenses,
          { method, pricing: 'separate' },
          options,
        )
      : { received: sales, tax: 0, result: sole(sales, expenses, options) };
    return { sales, expenses, ...c };
  };
  const coarse = 100_000,
    fine = 1000;
  let sales = Math.floor(target / coarse) * coarse;
  // Consumption tax received can make the required price lower than the target itself.
  if (method)
    sales = Math.floor(sales / (1 + P.invoice.taxRate) / coarse) * coarse;
  while (evaluate(sales).result.total < target) sales += coarse;
  sales = Math.max(0, sales - coarse);
  while (evaluate(sales).result.total < target) sales += fine;
  return { target, ...evaluate(sales) };
}
export const reverseTargets = [20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100];

import { P } from '../tax/params';
import {
  requiredSales,
  REVERSE_MAX_MONTHLY,
  type TaxMethod,
} from '../tax/monthly';
import { man, yen } from '../tax/format';
import { rows } from './markup';
export const reverseMethods = {
  none: undefined,
  '2wari': '2割特例',
  '3wari': '3割特例',
  kani: '簡易課税',
} as const satisfies Record<string, TaxMethod | undefined>;
export type ReverseMethodKey = keyof typeof reverseMethods;
export interface ReverseState {
  take: number;
  rate: number;
  blue: number;
  tax: ReverseMethodKey;
  age40: boolean;
  jigyo: boolean;
}
export const reverseDefaults: ReverseState = {
  take: 30,
  rate: 10,
  blue: P.deductions.blue,
  tax: 'none',
  age40: false,
  jigyo: true,
};
const decimal = (raw: string) => {
  const s = raw.normalize('NFKC').trim().replace(/,/g, '');
  return /^\d+(?:\.\d{1,2})?$/.test(s) ? Number(s) : NaN;
};
/** Values come from a form or a shared URL; anything unexpected is an error, never echoed. */
export function parseReverse(q: URLSearchParams) {
  const s = { ...reverseDefaults },
    errors: string[] = [];
  if (q.has('take')) s.take = decimal(q.get('take')!);
  if (q.has('rate')) s.rate = decimal(q.get('rate')!);
  if (q.has('blue')) s.blue = decimal(q.get('blue')!);
  if (q.has('tax')) s.tax = q.get('tax') as ReverseMethodKey;
  if (q.has('age40')) s.age40 = q.get('age40') === '1';
  if (q.has('jigyo')) s.jigyo = q.get('jigyo') === '1';
  const max = REVERSE_MAX_MONTHLY / 10000;
  if (!(s.take >= 1 && s.take <= max))
    errors.push(`手取りは1〜${max}万円で入力してください。`);
  if (!(s.rate >= 0 && s.rate <= 90))
    errors.push('経費率は0〜90%で入力してください。');
  if (![0, 100000, 650000].includes(s.blue))
    errors.push('申告の方法を選び直してください。');
  if (!Object.hasOwn(reverseMethods, s.tax))
    errors.push('消費税の扱いを選び直してください。');
  return { state: s, errors };
}
export function serializeReverse(s: ReverseState) {
  return new URLSearchParams({
    take: String(s.take),
    rate: String(s.rate),
    blue: String(s.blue),
    tax: s.tax,
    age40: s.age40 ? '1' : '0',
    jigyo: s.jigyo ? '1' : '0',
  });
}
export function renderReverse(s: ReverseState) {
  const method = reverseMethods[s.tax];
  const m = requiredSales({
    monthly: s.take * 10000,
    expenseRatio: s.rate / 100,
    options: { blue: s.blue, age40: s.age40, jigyo: s.jigyo, extra: 0 },
    method,
  });
  const r = m.result,
    limited = s.tax === '2wari' || s.tax === '3wari';
  const over = m.sales > P.invoice.specialLimit;
  const notes = [
    limited && over
      ? '<p class="metric-note">年間の売上が1,000万円を超えます。この売上が続くと、2年後からは2割特例・3割特例を使えません。簡易課税でも確認してください。</p>'
      : '',
    !method && over
      ? '<p class="metric-note">年間の売上が1,000万円を超えます。この売上が続くと、2年後からは消費税の納税が必要です。「消費税」の条件を変えて確認してください。</p>'
      : '',
  ].join('');
  const items: [string, number][] = [
    [method ? '売上（税抜）' : '売上', m.sales],
    ...(method
      ? ([['受け取る消費税', m.received - m.sales]] as [string, number][])
      : []),
    ['経費', -m.expenses],
    ...(method ? ([['納める消費税', -m.tax]] as [string, number][]) : []),
    ['国民健康保険', -r.kk],
    ['国民年金', -r.pn],
    ['所得税', -r.it],
    ['住民税', -r.rt],
    ['個人事業税', -r.jg],
    ['年間の手取り', r.total],
  ];
  return `<div class="headline result-primary"><span class="kicker">手取り月${man(s.take * 10000)}に必要な売上${method ? '（税抜）' : ''}</span><div class="big" data-reverse-total>月 ${man(m.sales / 12)}</div><div class="metric-grid"><div><span>年間の売上</span><b>${man(m.sales)}</b></div><div><span>10か月稼働なら月単価</span><b>${man(m.sales / 10)}</b></div></div>${notes}<p class="assumptions">東京23区・単身の概算で、正確な税額を保証しません。売上は1,000円単位で切り上げた目安です。10か月稼働の単価は、年間の売上を10で割った金額です。</p></div><section class="block"><h2>年間の内訳</h2>${rows(items)}<a class="primary-link" href="/tools/tedori/?sales=${m.sales / 10000}&exp=${m.expenses / 10000}">この売上・経費を手取り計算で確認 →</a>${method ? `<p class="assumptions">手取り計算は消費税を含まないため、手取りは${yen(r.total)}と一致しません。</p>` : ''}</section>`;
}

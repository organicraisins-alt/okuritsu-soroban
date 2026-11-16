import type { SoleResult } from '../tax/sole';
import { man } from '../tax/format';
import { taxAndInsuranceTotal } from '../tax/page-summary';

/** Search snippet copy assembled only from the existing tax calculation. */
export function incomeSearchCopy(amount: number, result: SoleResult) {
  return {
    title: `個人事業主・フリーランス年収${amount}万円の税金と手取り`,
    description:
      `税金と保険料の合計は約${man(taxAndInsuranceTotal(result))}` +
      `（所得税${man(result.it)}・住民税${man(result.rt)}・国保${man(result.kk)}・年金${man(result.pn)}・事業税${man(result.jg)}）、` +
      `手取りは約${man(result.total)}。ここでの年収は売上から経費を引いた利益です。東京23区・単身・令和8年分の概算。`,
  };
}

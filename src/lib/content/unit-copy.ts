import { man } from '../tax/format';
import type { unitPriceSummary } from '../tax/monthly';
/** Search copy and FAQ assembled only from the calculated summary. */
export function unitPriceCopy(
  unit: number,
  m: ReturnType<typeof unitPriceSummary>,
) {
  const take = man(m.result.total / 12),
    three = m.consumption.find((x) => x.method === '3割特例')!;
  return {
    title: `フリーランス単価${unit}万円の手取りは月いくら？`,
    description: `月単価${unit}万円（年間売上${man(m.sales)}）の手取りは月約${take}、年約${man(m.result.total)}。消費税を納める場合、稼働が11・10か月の場合、経費率を変えた場合も比較。東京23区・単身・経費10%の概算です。`,
    faqs: [
      {
        question: `個人事業主の月収${unit}万円の手取りはいくらですか？`,
        answer: `月の売上が${unit}万円で経費が10%なら、手取りは月約${take}です。経費を引いた利益が月${unit}万円なら、年間の利益は${man(m.sales)}で、手取りは月約${man(m.byRatio[0]!.result.total / 12)}になります。`,
      },
      {
        question: `単価${unit}万円は会社員の月給${unit}万円と同じですか？`,
        answer:
          '同じではありません。フリーランスは国保と年金を全額自分で払い、仕事の経費も単価から出します。有給休暇や賞与、会社が半分負担する厚生年金もありません。',
      },
      {
        question: 'インボイス登録をすると手取りはどれくらい減りますか？',
        answer: `3割特例を使い、契約が消費税込みで月${unit}万円のままなら、納税額は年約${man(three.included.tax)}です。消費税を別に受け取れる契約なら、受け取る消費税から納めます。`,
      },
    ],
  };
}

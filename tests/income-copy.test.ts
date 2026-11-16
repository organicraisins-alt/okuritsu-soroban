import { describe, expect, it } from 'vitest';
import { incomeSearchCopy } from '../src/lib/content/income-copy';
import { sole } from '../src/lib/tax/sole';
import { standardOptions } from '../src/lib/tax/content';

describe('年収別ページの検索文言', () => {
  it.each([
    {
      amount: 400,
      prefix:
        '税金と保険料の合計は約96.9万円（所得税8.8万円・住民税23.5万円・国保37.6万円・年金21.5万円・事業税5.5万円）、手取りは約303.1万円',
    },
    {
      amount: 600,
      prefix:
        '税金と保険料の合計は約172.7万円（所得税35.5万円・住民税41.4万円・国保58.8万円・年金21.5万円・事業税15.5万円）、手取りは約427.3万円',
    },
    {
      amount: 900,
      prefix:
        '税金と保険料の合計は約302万円（所得税91.3万円・住民税68.2万円・国保90.5万円・年金21.5万円・事業税30.5万円）、手取りは約598万円',
    },
  ])('利益$amount万円で税負担を先に表示する', ({ amount, prefix }) => {
    const result = sole(amount * 10000, 0, standardOptions);
    const copy = incomeSearchCopy(amount, result);
    expect(copy.title).toBe(
      `個人事業主・フリーランス年収${amount}万円の税金と手取り`,
    );
    expect(copy.description.startsWith(prefix)).toBe(true);
    expect(copy.description).toContain(
      'ここでの年収は売上から経費を引いた利益',
    );
  });
});

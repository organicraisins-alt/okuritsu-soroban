# 年収別ページの検索意図改善 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 年収別25ページで税負担の答えを検索結果と冒頭に明示し、現行計算・URLを維持して公開する。

**Architecture:** 既存の`incomeSummary()`と`taxAndInsuranceTotal()`を表示用の短い文言へ整形し、`IncomePage.astro`で共通表示する。税計算式、会社員比較、公開ページ数は変更しない。

**Tech Stack:** Astro 7、TypeScript、既存CSS、Vitest、Cloudflare Pages。

**Spec:** `docs/superpowers/specs/2026-11-17-income-search-intent-design.md`

## Global Constraints

- 金額は必ず`src/lib/tax`の結果から取得する。
- 既存URL、税計算、会社員比較、サイトマップ60件と雛形6件noindexを維持する。
- 今回の公開に未公開の`codex/glass-dashboard`を含めない。
- Search Consoleの未受領数値を推測しない。

## Review Focus

- 300万円から2,000万円まで、titleとdescriptionに正しい利益額が出る。
- 税負担合計は5内訳の和で、利益−手取りと一致する。
- 375pxで大きな2金額と注記が横にはみ出さない。
- 概算・利益の定義・売上換算への導線が結論の近くにある。
- 会社員比較や事業税ガイドの既存内容が変更されない。

---

### Task 1: 年収別の検索文言と結論

**Files:** `src/lib/content/income-copy.ts`（新規）、`tests/income-copy.test.ts`（新規）、`src/components/IncomePage.astro`、`src/styles/global.css`

**Interfaces:** `incomeSearchCopy(amount: number, result: SoleResult)`がtitleとdescriptionを返す。税負担は`taxAndInsuranceTotal(result)`。

- [x] 400・600・900万円の税額と文言を固定した失敗テストを書く。
- [x] テストの失敗を確認する。
- [x] 表示用の文言と共通ページの結論を実装する。
- [x] テストの成功を確認する。
- [x] 375pxで結論の読みやすさと25ページの横はみ出しを確認する。

### Task 2: 全体検証と公開

**Files:** `docs/search-console/2026-11-17.md`（記録済み）、必要に応じて検証記録。

- [x] `npm test`、`npm run check`、`PUBLIC_SITE_URL=https://okuritsu-soroban.com npm run build`を実行する。
- [x] sitemap60件・雛形6件noindex、25ページのtitle/description、375pxの横はみ出しを確認する。
- [x] 変更前後の400・600・900万円のtitle/descriptionを一覧化する。
- [x] 本番へ公開し、HTTP 200と新しいtitle/descriptionを実測する。

公開先：`https://e07f027c.dokuritsu-soroban.pages.dev`（Cloudflare Pages本番ブランチ）。独自ドメインの`/nenshu/400/`・`/nenshu/600/`・`/nenshu/900/`がHTTP 200で、新しいtitleとdescriptionを返すことを確認した。公開サイトマップは60件、雛形6件はnoindexかつサイトマップ外。

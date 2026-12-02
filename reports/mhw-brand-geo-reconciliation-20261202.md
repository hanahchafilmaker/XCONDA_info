# MHW / reviewer request reconciliation — brand, GEO, approval, contact, English scope

**Date:** 2026-12-02  
**Repository:** `hanahchafilmaker/XCONDA_info` @ `c9b8aab` (PR #219 merged)  
**Purpose:** separate CEO decisions, current operating policy, MHW recommendations, and superseded routing before editing. This report records evidence and an edit queue; it does not turn a recommendation into an approval.

## 1. Authority map

### A. CEO decisions explicitly documented

| Date | Decision | Current effect |
|---|---|---|
| 2026-11-14 | Do not build a separate blog. Keep Notion → Hub publishing; English Hub moves to `www.xconda.ai/hub/`; Korean stays at `hub.xconda.ai`; Japanese/Chinese stay for now. | Still the documented structure. MHW's later `xconda.ai/blog` proposal is not an approval. |
| 2026-11-14 | `cuberry.kr` remains company + studio until `cubeberry.ai` is corrected; then move company-site entry in stages. | Do not immediately replace the Korean company identity with `cubeberry.ai`. |
| 2026-11-15 | Language list order is English, Korean, Japanese, Chinese; primary/default language remains Korean. | Display order and `PRIMARY_LANG` are separate decisions. |
| 2026-11-22 | Product name is **Xconda** (capital X only) in running text, not XCONDA/XConda/xconda. | Recorded in the Dec. 1 Fact Sheet. Conflicts with the Nov. 11 brand book and most current site copy; needs controlled reconciliation, not a blind mass rename. |
| 2026-11-27 | Domain/email split: Korean → `cubeberry@cuberry.kr`; global/US product → `product@cubeberry.ai`; payments/contracts → `info@cubeberry.ai`. | Current app/footer/JSON-LD routing through `supportEmailFor(lang)`. |
| 2026-12-02 | PR #219: English support answers use `product@cubeberry.ai`; remove the Korean phone from English support answers; payment/contract stays `info@cubeberry.ai`; Korean legal company details remain. | Merged into the current head. This is the newest English-support decision. |

The Nov. 14 all-language Korean-support decision and the intermediate English `info@cubeberry.ai` decision are **historical**, not current routing.

### B. Current operating / public-source policy

| Source | What it establishes | What it does not establish |
|---|---|---|
| [Xconda Fact Sheet — approved for public use](https://www.notion.so/4122ebc017ad8136a6a0e5cea7924d8a), version Dec. 1, 2026 | Public claims must be traceable to the Hub; “Being confirmed” numbers must not be quoted. Product: “AI video and image production platform.” English Hub `www.xconda.ai/hub/`, Korean Hub `hub.xconda.ai`; no separate blog. Naming and first-mention rules. General company support is listed as `cubeberry@cuberry.kr`. | It is not, by itself, evidence that every MHW recommendation was CEO-approved. Its general support line does not document the newer market-specific English routing in PR #219. |
| [UTM Rules v1.0](https://www.notion.so/4132ebc017ad81fcb514c184d20ba36d), confirmed Nov. 13 | Individual posts need **no prior approval**; Cubeberry reviews the link log **weekly**; a new campaign needs registration at least three business days ahead. | No blanket written-approval or monthly-approval rule for every post. |
| `HANDOFF.md` §11.6 + PR #219 | Current language/market contact split and implementation points. | The Nov. 14 report remains a historical record, not a reason to roll back current routing. |
| Nov. 8 execution plan | MHW long-form drafts are checked against the Fact Sheet; the planned response target is one business day. | This is a long-form review workflow, not a brand-book rule requiring written approval of every social post. |

### C. MHW recommendations and working material — not CEO approvals

- **US SEO/GEO deck:** proposes `xconda.ai/blog`, public feature pages, `cubeberry.ai` as primary company identity, one shared Organization ID, and US-only KPIs. It also says targets are set **after** the week-1 US baseline.
- **Social audit/plan:** proposes profile fixes, monthly content calendars, monthly performance reports, a 90-day review, and a social content mix of 40% results / 30% tips / 20% community / 10% offers. These are recommendations and reporting cadence, not approval requirements.
- **Brand book (prepared by MHW Digital, updated Nov. 11):** Cubeberry leads; “XCONDA, by Cubeberry” on first use; XCONDA always capitals; “XCONDA Studio — AI video production platform, developed by Cubeberry”; voice line “Proven on air, not just on a demo reel.” The body has 18 pages and ends after templates/thank-you. The contents lists “07 Contact & Channels,” but that section is not present in the supplied body.
- **Verification workbook and 30/60/90 workbook:** US-focused working material. The AI visibility test is **10 prompts × 4 engines**; the English review is a sample of **10 Hub pages**. The plan is US-only and defers targets until after baseline.

### D. Historical routing / measurements to preserve as history

- Nov. 14: all Hub languages → `cubeberry@cuberry.kr`; later English-only `info@cubeberry.ai` was an intermediate step. Both are superseded for current routing by the Nov. 27 split and PR #219.
- `50.4` GEO Score and `30.5%` AI Share of Mention are **Oct. 22 GEOcare/Cubeberry-tool values**, repeated by MHW as a baseline and explicitly “not yet re-measured.” They are not MHW-measured November results.
- The Nov. 9 workbook records the English Articles DB at zero. The later plan's first batch is two articles. Neither establishes a 21-article assignment.

## 2. Requested-item reconciliation and edit decision

| Requested check | Evidence found | Decision for this pass |
|---|---|---|
| **Exact main descriptor** | Current JSON-LD: “Developer and operator of XCONDA, the AI storyboard and video production platform.” Fact Sheet: “AI video and image production platform.” Brand book: “AI video production platform, developed by Cubeberry.” The proposed **“AI-Powered Creative Production Platform”** was not found in the Fact Sheet, brand book, either MHW deck, or repository history. | **Do not insert the unverified phrase.** Choose an exact source-aligned descriptor together with the naming decision below; do not silently substitute a third wording. |
| **Exact footer tagline** | Current `footer.tagline`: “Directing Tools for AI Video — Storyboard & Blocking. The fastest way to get all Xconda news and how-tos.” The proposed **“Plan, direct and generate AI video and images, in one place.”** was not found in the supplied sources. The brand-book line “Proven on air, not just on a demo reel.” is a voice example, not a verified footer replacement. | **No change.** A tagline needs an approved source/decision. |
| **First mention with “AI video pre-production”** | The Dec. 1 Fact Sheet explicitly says: first mention in titles/descriptions = **“Xconda by Cubeberry, AI video pre-production”**, and records that wording as updated Dec. 1. This is now a public-source rule, not merely MHW wording. It directly conflicts with the standing edit instruction to remove “AI video pre-production” from the first-mention brand position. No such first-mention string currently exists in the repository source. | **Decision required; no silent resolution.** Until decided, do not add the phrase. If editing a first mention under the standing instruction, use only the approved brand relationship without the pre-production suffix and ask the Fact Sheet owner to reconcile the sheet. |
| **Product capitalization** | Fact Sheet Naming: “Xconda,” capital X only (CEO decision Nov. 22). Brand book: “XCONDA is always capitals.” Current site metadata and copy predominantly use XCONDA, while `BRAND_NAME` is already Xconda. | **Naming decision required before descriptor rollout.** Do not mass-rename generated pages or mix the two systems casually. |
| **GEO 30-question set** | Available sets are the local 12 candidates (KR 6 + EN 6), the local plan for brand 5 + category 10, and MHW's 10 US prompts tested on four engines. No authoritative 30-question list was located. | **Do not fabricate or expand to 30.** Keep the existing candidates/test as separate instruments until the owner supplies the approved list and measurement conditions. |
| **5% · 10% · 15% targets and geography** | No approved target set was found. MHW's deck/workbook are **US-only** and say targets follow the week-1 baseline. Brand-book 30/25/20/15/10 is a content-pillar mix; social 40/30/20/10 is a post mix; brand-book colour proportions also contain 5/10/15. None is a GEO target. | **Do not publish targets.** Geography is US in MHW's plan, but the numeric targets and their approval remain unconfirmed. |
| **Brand-book written approval / monthly review** | No written-approval or monthly-review clause appears in the extracted 18 brand-book pages. Current UTM policy = no individual-post preapproval + weekly log review. MHW social = monthly calendars/reports and 90-day review. MHW SEO = XCONDA reviews long-form content before publishing. | **Do not add the claimed clause.** Keep social logging, long-form review, and performance reporting as separate workflows. |
| **Intended US contact-address change** | Current English/Japanese/Chinese `qna/contact-inquiry` and chatbot contact text already use `276 5th Ave, Ste 704-2816, New York, NY 10001`, `+1-888-202-1989`, and `info@cubeberry.ai` for payments/contracts. No newer intended street address was found in the supplied sources. JSON-LD intentionally carries only DE/US region/country for the reseller. | **No address change.** A new exact address, effective date, and scope (English only or all locales; Q&A/chatbot/JSON-LD) are required first. |
| **21-English-article review scope** | MHW verification covers 10 sample Hub pages; the Nov. 9 sheet has English Articles DB at zero; the plan's first batch is two. Internal task #59 proposes Cubeberry checks facts/prices/notation while MHW handles prose, and warns that one-business-day review is difficult at 3+ posts/week. The `11/21` in the Nov. 14 report is a deadline, not 21 articles. | **Do not create a 21-article commitment.** Confirm the actual list, owner split, and review capacity separately. |
| **Current contact routing** | `supportEmailFor(lang)`: `ko` → `cubeberry@cuberry.kr`; `en/ja/zh` → `product@cubeberry.ai`. Payments/contracts → `info@cubeberry.ai`. PR #219 removed Korean phone/address from English support answers while retaining legal Korean company information. | **Confirmed; preserve.** Do not restore the historical all-language Korean routing or replace product support with the general Fact Sheet support line. |

## 3. Edit queue

### Applied now

- Added this reconciliation report only.
- **No production source, generated page, contact, descriptor, tagline, GEO target, or article-scope edit was applied.** The requested replacements are unverified or in direct conflict, and the confirmed contact/Hub behavior is already present at the current head.

### Safe edits after an explicit decision/source

1. **Naming + descriptor package:** select “Xconda” vs “XCONDA,” then update `src/content/seo.js` Organization `description` and the test that currently asserts `/Developer and operator of XCONDA/`; regenerate static pages rather than hand-editing them.
2. **First-mention package:** either (a) retain the standing instruction and revise the Fact Sheet, or (b) accept the Dec. 1 Fact Sheet wording verbatim. Then apply it only to the agreed title/description surfaces with one shared constant/rule.
3. **Footer tagline:** apply only after the exact approved sentence is supplied; update `src/i18n/dict.ts` and the relevant UI/static checks together.
4. **GEO measurement:** add the approved question list, target values, geography, baseline date, engine/model set, and repetition rules to the measurement document; keep candidate questions separate from approved monitoring questions.
5. **US address:** update all intended surfaces from one source after the exact replacement address and effective date are confirmed.
6. **English review scope:** record the actual article inventory and review split before promising a count or turnaround.

## 4. Implementation map for the confirmed-current state

- Organization descriptor: `src/content/seo.js` (`siteJsonLd`, current line ~955).
- Footer tagline: `src/i18n/dict.ts` (`footer.tagline`, current lines 207–210).
- Market support routing: `src/content/seo.js` (`supportEmailFor`), `src/components/Qna.tsx`, `src/components/Closing.tsx`, `src/content/chatContact.js`.
- Localized notes and contact/address answers: `content/i18n/{en,ja,zh}.json`; English contact page is generated from the `en.json` source.
- Regression contracts: `scripts/seo.test.mjs`, `scripts/smoke.mjs`, `scripts/i18n-qc.mjs`.
- Do not hand-edit generated `en/`, `ja/`, `zh/`, root HTML, or `assets/chat-i18n-*.json`; regenerate with `node scripts/build-seo.mjs` after a source change.

## 5. Sources consulted

- Public Fact Sheet (Dec. 1, 2026) and UTM Rules v1.0 (confirmed Nov. 13, 2026).
- Cubeberry Brand Book, updated Nov. 11, 2026 — all 18 supplied pages extracted and checked.
- MHW US SEO/GEO Strategy deck and MHW Social Media Audit & Growth Plan — slides and notes checked.
- MHW verification workbook, MHW 30/60/90 workbook, Nov. 8 status review, Marketing Ops sheet, Nov. 9 task workbook, internal Links/Tasks sheets.
- Repository reports: `seo-geo-action-plan-draft-20261101.md`, `seo-geo-execution-plan-20261108.md`, `utm-rules-20261109.md`, `mhw-hub-blog-objection-review-20261114.md`, `hub-improvement-report-to-ceo-20261114.md`, `HANDOFF.md`.
- PR #219 metadata/body and current source at `c9b8aab`.

**Verification note:** this pass was evidence reconciliation and documentation only. No build or test suite was run because no production source was changed.
---

## 6. Implementation addendum (2026-12-02, branch `arena/4ed497c8-xconda-info`)

The user subsequently directed **“수정가능한거 싹 수정”** and supplied the approved wording, so the earlier “decision required / no change” gates in §2 are now resolved for repository-side copy by that direction:

- **Naming:** user-facing prose now uses **Xconda** (capital X only). Technical identifiers were preserved: `XCONDA_info` paths, `XCONDA_NEWs` Notion database, `__XCONDA_QNA_AI__`, worker/user-agent strings, attachment/file names, `#XCONDA` hashtags, and historical reports.
- **Tagline:** `footer.tagline` now uses exactly **“Plan, direct, and generate AI video and images in one place.”** (Korean footer keeps the approved English tagline plus the Korean hub description.)
- **Homepage first product introduction:** `home.description` now opens with **“Xconda is an AI video and image production platform developed by Cubeberry.”** and explains pre-production control. The Organization JSON-LD description carries the same approved definition.
- **Hub Q&A:** `qna/what-is-xconda` and `qna/xconda-vs-other-ai-video-tools` in `content/i18n/{en,ja,zh}.json` and the committed `notion-content.json` snapshot now use the developed-by-Cubeberry definition and name Flex Board, Blocking Board and Turn as the pre-production differentiator. The old mandatory “AI video pre-production” first-mention suffix was not retained.
- **Scoped descriptor:** “AI-Powered Creative Production Platform” was **not** added to website surfaces; it is reserved for the Brand Book cover and brand-introduction materials.
- **Generated outputs:** `npm run build` regenerated the static HTML, localized pages, `llms.txt`, sitemaps, chat translation assets, and `en/notion-content.json`; current-guide heads were refreshed with `scripts/refresh-current-guides.mjs`.
- **Still external / not performed here:** Brand Book and Fact Sheet edits, Notion source-page edits and re-sync, MHW publishing operations, GEO question-list sharing/measurement, and any unpublish/noindex decision for the already-live Seedance or KBS pages.

Verification: `npm run test:unit` and `npm run build` (see commit/PR description for final results).

# MHW 영어 글 리뷰 대응 — 404 원인 규명 · 회신문 · 재작업 목록

**작성:** 2026-12-04
**대상:** MHW(Peter) 2026-12-04 Slack — ①Brand Book v9.1 검토 요청 ②Hub 글 SEO/GEO/AEO 리뷰 1건 ③절차 질문 5개 ④"글 URL이 404"
**저장소:** `hanahchafilmaker/XCONDA_info` @ `6caad2a` (main) · 작업 브랜치 `arena/50556416-xconda-info`
**자동 점검:** [`reports/english-article-audit-2026-12-04.md`](./english-article-audit-2026-12-04.md) — `npm run audit:en:write`

> 이 문서는 **근거 기록**입니다. MHW의 제안을 승인으로 바꾸지 않고, 저장소에서 확인된 사실만 적습니다.
> 확인하지 못한 것은 "확인 필요"로 남깁니다.

---

## 1. 결론 — 404 는 "글이 죽은 것"이 아니라 "번역본이 없는 것"

| 확인 항목 | 결과 | 근거 |
|---|---|---|
| 해당 글 | `AI 영상, 처음이라면 이 순서로 시작하세요` (황보민혁 PD, 2026-11-27) | `post/ai-video-beginner-guide/index.html` |
| 한국어 주소 | **정상(200)** — 로그인 불필요, `noindex` 없음 | 운영 페이지 직접 열람(2026-12-04) |
| 사이트맵 | 등재됨 | `sitemap.xml` 204행 |
| `llms.txt` | 등재됨 | `llms.txt` 98행 |
| 영어 번역 원고 | **없음** | `content/i18n/{en,ja,zh}.json` 에 `post/ai-video-beginner-guide` 키 없음 |
| 영어 페이지 | **없음** | `en/post/ai-video-beginner-guide/` 폴더 없음 |
| 영어 공개 사이트맵 | **미등재** | `en/sitemap.xml`(→ `www.xconda.ai/hub/sitemap.xml`) 108개 URL 에 없음 |

**판정:** `/en/post/ai-video-beginner-guide/` · `/hub/post/ai-video-beginner-guide/` 가 404 인 것은 **정상 동작**입니다.
주소가 바뀐 것도, 삭제된 것도 아니므로 **301 리다이렉트를 만들지 않습니다**(만들면 없는 문서로 보내는 셈).

추가로, MHW가 리뷰한 제목 **"New to AI Video? Start in This Order"** 는 저장소 어디에도 없습니다.
한국어 원문을 기계번역해 본 것으로 보이며, 이는 곧 **A(키워드)·B(FAQ) 지적의 일부가 번역본 기준**이라는 뜻입니다.

---

## 2. MHW 절차 질문 5개 — 회신안

| # | 질문 | 회신 | 근거 |
|---|---|---|---|
| 1 | 키워드: 배정 키워드 변경 제안도 가능? | **가능. 단 근거(검색량·의도 출처)를 함께.** 이 글은 한국어 원문이므로 `AI video beginner guide` 는 언어가 맞지 않습니다. 한국어는 `AI 영상 초보자 가이드` 계열로 두고, 영어 키워드는 **영문 번역본이 생긴 뒤** 적용 | 원문 언어 = ko, 영문 번역 없음 |
| 2 | FAQ: 질문만? 답변까지? | **질문 + 초안 답변까지** 받고, 사실 근거는 큐브베리가 검수. 본문 수정은 **노션 원본**에서 해야 사이트에 반영 | `NOTION_SETUP.md` 발행 절차 |
| 3 | 리뷰만? 수정본까지? | **리뷰 문서 + 문장 단위 수정 제안**까지. 최종 본문 확정·게시는 큐브베리(노션 → Hana 검수) | 11-14 리뷰 워크플로 |
| 4 | 노션 `Published` = 라이브? | **맞습니다(한국어 기준).** 체크 → 스냅샷 → 사이트 반영(최대 약 2분, 스케줄 지연 시 수 시간). **영문 번역 유무와는 무관** | `notion-worker/worker.js` 81행 필터, `NOTION_SETUP.md` 195행 |
| 5 | 피드백 형식 | **글별 노션 코멘트 3줄 요약 + 통합 시트 1개**(URL·키워드·수정항목·FAQ·상태). 상세는 Slack | — |

> 4번 보충: 노션 영어 글 DB의 `Published` 도 "그 영어 글이 사이트에 있다"는 뜻이 **아닙니다**. 영어 사이트는
> `content/i18n/en.json` 번역 원고로 만들어지므로, **영어 DB 상태 ≠ 영어 사이트 게시 상태**입니다.

---

## 3. 그들이 놓친 것 — 이번 글에서 실제로 고칠 항목

| 항목 | 값 | 비고 |
|---|---|---|
| SEO 제목 길이 | **82자** (권장 60자) | 검색 결과에서 잘림. 노션 `SEO 제목` 칸 |
| 설명 = 제목 | `SEO 설명` 24자가 H1과 **완전히 동일** | 169행 중 이 글 하나뿐. 스니펫·AI 인용에 쓸 정보가 없음 |
| 제목 중복 | 같은 문장이 요약 p · H2 · 커버 alt 로 **3회** | 본문 구조 |
| FAQ | **없음**(용어 사전만) | MHW 지적 유효. 단 **블로그 글에는 `FAQPage` 구조화 데이터가 원래 없음**(Q&A 페이지만) → FAQ 를 넣으면 빌드 쪽 작업 필요 |
| 겹치는 Q&A | `/qna/easy-ai-video-tool-for-beginners/` (한국어만) | FAQ 신규 작성 전에 이 답변을 연결하는 편이 저렴 |

---

## 4. 범위 정정 — "영어 글 21편/16편"이 아니라

| 구분 | 수치 |
|---|---|
| 한국어 본문 글(블로그·뉴스·공지·가이드) | **50건** |
| 그중 영어 공개 | **19건** |
| 그중 영어 없음(= 영어 주소 404) | **31건** |
| 영어 공개 합계(Q&A 84 포함) | **103건** |
| 영어 폴더의 **이동 스텁**(목록에 넣으면 안 됨) | **5건** |

⚠️ `en/post/` 폴더는 16개지만 그중 **4개는 "페이지가 이동했습니다" 스텁**입니다.
MHW 가 영어 DB·리뷰 목록에 넣을 주소는 **공개 19건뿐**이며 전체 목록은 자동 점검 문서 5장에 있습니다.

**리뷰 대상 기준:** `https://www.xconda.ai/hub/sitemap.xml` (영어 공개분만). `hub.xconda.ai/en/…` 는 공개 주소가 아닙니다(301).

---

## 5. 브랜드북 v9.1 — 대조 전 확인할 것

파일이 아직 없어 대조하지 못했습니다. 받으면 아래 항목부터 봅니다(현재 확정 사실 기준).

| 항목 | 현재 확정 | 충돌 가능성 |
|---|---|---|
| 제품 표기 | **`Xconda`** (대문자 X만) — 2026-11-22 대표 결정 | 기존 브랜드북은 **`XCONDA` 전체 대문자**. v9.1 이 어느 쪽인지 확인 필요 |
| 첫 등장 표기 | `Xconda by Cubeberry, AI video pre-production` — Fact Sheet 12-01 | "AI video pre-production" 를 뺄지 말지 **미결** |
| 회사 표기 | `Cubeberry` / `큐브베리` · `cuberry.kr` 유지 | `cubeberry.ai` 로 즉시 교체 금지(11-14 결정) |
| 문의처 | ko → `cubeberry@cuberry.kr` · en/ja/zh → `product@cubeberry.ai` · 결제 → `info@cubeberry.ai` | 브랜드북에 단일 주소만 있으면 충돌 |
| contact 섹션 | 브랜드북 목차에 `07 Contact & Channels` 가 있으나 **본문 누락** | v9.1 에 실제로 들어갔는지 |

---

## 6. 글별 체크리스트 (자동 점검 요약)

전체 표는 [`english-article-audit-2026-12-04.md`](./english-article-audit-2026-12-04.md) 7장.

| 점검 항목 | 규칙 | 현재 |
|---|---|---|
| SEO 제목 60자 초과 | `SEO_TITLE_MAX` | 3건 (최장 82자 — 이번 글) |
| 설명 = 제목 | `SEO 설명` == `Title` | 1건 (이번 글) |
| 번역 없는 글 | i18n 원고·생성 페이지 모두 없음 | 31건(본문) / 64건(전체) |
| Slug 없음 | 주소 생성 불가 | 2건 (News 2건) |
| 이동 스텁 | `페이지가 이동했습니다` | 5건 (영어 폴더) |
| 끝난 프로모션 | `(종료)` 표기 | 2건 — 영어로도 공개 |

```bash
npm run audit:en          # 터미널 요약
npm run audit:en:write    # 이 표가 담긴 보고서 갱신
node scripts/english-article-audit.mjs --json   # 기계용
```

---

## 7. 남은 확인 (사람이 정할 것)

1. **Peter 가 접속한 정확한 URL** — 추정 `www.xconda.ai/hub/post/ai-video-beginner-guide/`. 회신에서 확인.
2. **영어 번역 우선순위** — 31건 중 어떤 글부터? (MHW 리뷰 순서와 번역 순서를 맞춰야 리뷰가 헛돌지 않음)
3. **SEO 제목·설명 수정 주체** — 노션 원본 기준. 이번 글은 큐브베리가 먼저 고치는 편이 빠름.
4. **블로그 글 FAQPage 구조화 데이터** — 넣을지 결정(현재 Q&A 전용).
5. **브랜드북 v9.1 파일** — 받는 대로 5장 표 채우기.

---

## 8. 참고 문서

- [`reports/mhw-brand-geo-reconciliation-20261202.md`](./mhw-brand-geo-reconciliation-20261202.md) — MHW 제안/승인 구분 규칙
- [`reports/ai-crawlers-and-agent-paths-20261126.md`](./ai-crawlers-and-agent-paths-20261126.md) — 404·에이전트 경로 정책
- [`reports/mhw-hub-blog-objection-review-20261114.md`](./mhw-hub-blog-objection-review-20261114.md) — 영어 글 품질 지적 원본
- [`reports/content-audit-20261108.md`](./content-audit-20261108.md) — Slug·커버 누락 점검

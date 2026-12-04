# 영어 기사 승인 → 허브 자동 반영 설계 — 2026-12-04

**질문(2026-12-04):** "영어랑 한글이랑 노션 페이지가 다르네. 검수는 내가 해야 하는데.
대시보드에서 MHW 영어 기사 승인하면 자동으로 허브에 업로드되면 좋겠는데."

**결론 먼저:** **노션 `Published` 체크로는 영어 글이 허브에 나타나지 않습니다.**
자동 반영을 붙이려면 경로가 하나 더 필요하고, 지금은 그 **앞단(게이트·변환)을 만들어 두었습니다.**
`npm run audit:mhw -- --file mhw-articles.json --write`

---

## 1. 왜 "영어랑 한글 노션 페이지가 다른가"

| | 한국어 | 영어 |
|---|---|---|
| 원본 | 노션 **XCONDA 뉴스** DB (`3b54d2ea…`) | 노션 **English Articles** DB (`6b8bcf8b…`) |
| 사이트로 가는 길 | `notion-worker` → `notion-content.json` → `scripts/build-seo.mjs` | `content/i18n/en.json` 의 `entries` → **같은 빌드** |
| 언제 사이트에 나타나나 | `Published` 체크 → 동기화(2분~수 시간) | **`content/i18n/en.json` 에 항목이 들어가고 `npm run build` 가 돌 때** |

즉 **영어 글은 노션 영어 DB에서 자동으로 흘러오지 않습니다.**
영어 DB는 작업 공간이고, 사이트는 `content/i18n/en.json`(사람이 키를 넣는 파일)을 원본으로 씁니다.
그래서 한국어 Notion 과 영어 Notion 이 서로 다른 페이지처럼 보이는 것이 정상입니다.

---

## 2. 지금 실제 상태 — 대시보드 스냅샷(`mhw-articles.json`, 2026-12-03) 기준

| 글 | 대시보드 status | 대시보드 hubUrl | 실제 영어 페이지 | 판정 |
|---|---|---|---|---|
| `ai-video-beginner-guide` | Published | `hub.xconda.ai/en/post/…` | **없음** | 승인했는데 사이트에 없음 |
| `scenario-to-final-video` | Published | `hub.xconda.ai/en/post/…` | 있음 | 주소 표기가 옛 것(현재 404 경로) |
| `flexboard-storyboard-guide` | Published | `hub.xconda.ai/en/post/…` | 있음 — **`en/guide/`** | 주소가 post 가 아니라 guide |

**문제 3가지**
1. 대시보드 `status: Published` ≠ 사이트 게시. (초보자 가이드가 대표 사례)
2. `hubUrl` 이 `hub.xconda.ai/en/…` — 현재 **공개 주소가 아닙니다**(301 → `www.xconda.ai/hub/`).
3. 프라이머리 키워드가 **제목·설명·본문 어디에도 없습니다**.

| 글 | 지정 키워드 | 제목 | 설명 | 본문 |
|---|---|---|---|---|
| 초보자 가이드 | ai video beginner guide | ✗ | ✗ | 0회 |
| 시나리오→영상 | ai video production workflow | ✗ | ✗ | 0회 |
| 플렉스보드 | ai storyboard generator | ✗ | ✗ | 0회 |

→ MHW 가 제안한 "A. 키워드 반영"을 **먼저 반영한 뒤** 승인하는 순서가 맞습니다.

---

## 3. 만든 것 (오늘)

### `scripts/mhw-approval-gate.mjs` — 승인 → 반영 게이트

```bash
# 1) 대시보드 스냅샷을 그대로 받아 검사 (아무것도 쓰지 않음)
node scripts/mhw-approval-gate.mjs --file mhw-articles.json

# 2) 보고서 + en.json 에 합칠 조각 생성
node scripts/mhw-approval-gate.mjs --file mhw-articles.json --write
```

**하는 일**
- `status` 가 `Published` 인지 확인 (**Draft 는 통과 불가**)
- 한국어 원문 글이 저장소에 있는지 확인 (없으면 막음 — 허브는 "한국어 원문 + 번역" 구조)
- MHW HTML 원고(`<b>`·`<callout>`·`<image>`·마크다운 표) → 허브 블록(`p`·`h2`·`ul`·`table`·`callout`·`img`)
- `hubUrl` 을 **실제 공개 주소로 교정** (`www.xconda.ai/hub/…`, 섹션 자동 판별)
- 출력: `reports/mhw-approval-gate-<날짜>.md` · `reports/mhw-approval-patch-<날짜>.json`

**일부러 하지 않는 일**
- `content/i18n/en.json` 자동 수정 (사람이 조각을 확인하고 합칩니다)
- `review` 를 "검수 완료"로 쓰기 (검수는 대표님이 하는 것 — 자동으로 완료 표시하지 않습니다)
- 이미지 업로드 (노션 파일 블록은 URL 이 없어 **자동 반영 불가** — 글마다 12~33장)

---

## 4. 원하시는 "승인하면 자동 업로드" — 붙이는 방법 3안

> **2026-12-04 결정: A안으로 갑니다.** 조건(①`승인` 체크박스 ②이미지 처리) 중
> **이미지는 자동화로 해결**했습니다(아래 4-1). 남은 것은 노션 쪽 설정뿐입니다.

| 안 | 구조 | 사람이 하는 일 | 걸리는 점 |
|---|---|---|---|
| **A. 노션 영어 DB → 자동 (권장)** | 워크플로가 영어 DB에서 `Published && 승인` 행을 읽어 → 블록 변환 → `content/i18n/en.json` 갱신 → `npm run build` → 커밋·배포 | 영어 DB에서 **승인 체크만** | 이미지 자동 반영 불가(사람 업로드). DB 속성에 "승인" 체크박스가 필요 |
| **B. 대시보드 → 자동** | `xconda-planning` 에서 승인하면 `repository_dispatch` 로 이 저장소 워크플로 호출 → 게이트 → 빌드 | 대시보드에서 승인 버튼 | 대시보드는 지금 **정적 사이트(읽기 전용)** — 승인 상태를 저장할 곳이 없습니다(GitHub API + 토큰 필요) |
| **C. 반자동(오늘 만든 것)** | 승인 후 `npm run audit:mhw --write` → 조각 확인 → 빌드 | 명령 1회 + 조각 확인 | 가장 안전. 이미지·검수 품질을 사람이 잡음 |

**A안 조건 — 1개 해결, 1개 남음**

| 조건 | 상태 |
|---|---|
| ① 영어 DB에 `승인` 체크박스 신설 (`Published` 와 분리) | **노션에서 직접 해야 합니다** (아래 4-3) |
| ② 이미지 33장 처리 | ✅ **해결** — 노션 API 로 내려받아 `assets/en/<slug>/` 에 자동 저장 (4-1) |
| ③ `review` 자동 표기 금지 | ✅ 유지 — 기존 `review` 값은 덮어쓰지 않습니다 |

---

### 4-1. 이미지 문제가 해결된 이유 (중요)

전에는 "이미지 33장은 노션 **파일 블록**이라 URL 이 없어 자동 반영 불가"라고 했습니다.
그건 **대시보드 JSON** 을 봤기 때문입니다. 대시보드는 노션 공개 페이지를 긁어 만든 것이라
파일 블록이 `attachment:` 로만 남습니다.

**노션 API(`GET /v1/blocks/{id}/children`)로 직접 읽으면 임시 다운로드 URL 이 옵니다.**
그래서 워크플로가 이미지를 직접 내려받아 저장소에 커밋합니다.

| 방식 | 이미지 |
|---|---|
| 대시보드 JSON (2026-12-03) | `attachment:xxx` — URL 없음 |
| **노션 API (새 경로)** | `https://prod-files-secure.s3…` — 받아서 `assets/en/<slug>/<hash>.png` 로 저장 |

안전장치:
- 이미지가 **1장이라도 실패하면 그 글은 반영하지 않습니다**(깨진 이미지로 공개 방지).
- 허브 빌드는 `assets/en/` 안의 이미지와 `https://` 만 렌더합니다(`javascript:`·`data:` 차단).
- 20MB 초과·이미지가 아닌 응답은 거부합니다.

### 4-2. 자동 반영 흐름 (구현 완료)

```
노션 영어 DB 에서 `승인` 체크
        │  (최대 20분, schedule 4·24·44분 / 또는 Actions 에서 즉시 실행)
        ▼
scripts/notion-en-sync.mjs
  ├ 승인(true) 페이지만 읽음            ← 그 밖 페이지는 읽지도 않음
  ├ 본문 블록 → 허브 블록 (p·h2·h3·ul·ol·quote·callout·table·code·img)
  ├ 이미지 다운로드 → assets/en/<slug>/
  ├ mhw-approval-gate 규칙 통과 (한국어 원문 없으면 보류 · 제목/설명 길이)
  └ 통과분만 content/i18n/en.json 에 기록 (review 는 기존 값 유지)
        ▼
node scripts/build-seo.mjs  →  /en/post/<slug>/ · sitemap.xml
        ▼
커밋([skip ci]) → GitHub Pages 배포 → IndexNow
```

실행 명령:

```bash
# 확인만 (파일을 쓰지 않음)
NOTION_TOKEN=… NOTION_EN_DATABASE_ID=… node scripts/notion-en-sync.mjs --dry-run

# 승인 1건만 반영
node scripts/notion-en-sync.mjs --write --slug ai-video-beginner-guide

# 승인된 글 전부 반영
npm run en:sync -- --write
```

### 4-3. 노션에서 해야 할 일 (5분, 대표님/ MHW)

1. 영어 글 DB에 **체크박스 속성 `승인`** 을 추가합니다.
   - `Published`(노션 공개 표시)와 **다른** 속성입니다. 둘 다 켤 필요는 없습니다.
2. 저장소 → Settings → Secrets and variables → Actions 에 등록:
   | 이름 | 종류 | 값 |
   |---|---|---|
   | `NOTION_TOKEN` | Secret | 기존 동기화와 같은 토큰 |
   | `NOTION_EN_DATABASE_ID` | Variable | 영어 글 DB 의 **data source ID** |
   | `NOTION_EN_APPROVE_PROP` | Variable | (선택) 체크박스 이름을 `승인` 이 아닌 다른 이름으로 했다면 그 이름 |
3. 노션 통합(integration) → **Connections → 영어 글 DB 연결**. 연결하지 않으면 `404 object_not_found` 가 납니다.
4. Actions → `영어 승인 → 허브 반영 (노션 체크박스)` → **Run workflow → dry_run 체크** 로 먼저 확인합니다.

> ⚠️ 자동 반영을 켜기 전에 **키워드 3건 0회**를 먼저 고쳐야 합니다. 지금 자동화하면
> "키워드가 본문에 없는 글"이 그대로 사이트에 올라갑니다.

---

## 5. 지금 바로 할 수 있는 것 (대표님 검수 부담 줄이기)

| 순서 | 할 일 | 시간 |
|---|---|---|
| 1 | 대시보드/노션 `hubUrl` 3건을 `www.xconda.ai/hub/{post\|guide}/{slug}/` 로 고치기 | 5분 |
| 2 | 영어 DB 에 `승인` 체크박스 + `NOTION_EN_DATABASE_ID` 등록 → 워크플로 dry-run | 10분 |
| 3 | 초보자 가이드: 노션 `승인` 체크 → 워크플로 실행(이미지 자동) → 대표님 검수 | 30분 |
| 4 | `seoTitle` 164자 초과 1건(`flexboard`) 줄이기 | 5분 |
| 5 | 프라이머리 키워드를 제목·첫 문단에 넣기(MHW에 요청) | MHW |

---

## 6. 참고

- 자동 점검: [`reports/english-article-audit-2026-12-04.md`](./english-article-audit-2026-12-04.md) (`npm run audit:en`)
- 게이트 결과: [`reports/mhw-approval-gate-2026-12-04.md`](./mhw-approval-gate-2026-12-04.md)
- 반영 조각: `reports/mhw-approval-patch-2026-12-04.json`
- 자동 반영: `scripts/notion-en-sync.mjs` · `.github/workflows/notion-en-sync.yml` · 테스트 `scripts/notion-en-sync.test.mjs`
- 실행 결과 요약: `reports/notion-en-sync-<날짜>.md`
- 대시보드 스냅샷 출처: `hanahchafilmaker/xconda-planning` › `marketing/mhw-articles.json` (fetchedAt 2026-12-03)

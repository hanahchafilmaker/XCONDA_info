# MHW 영어 승인 → 허브 반영 게이트 — 2026-12-04

승인 글 **3건** · 통과 **3** · 보류 **0**

대시보드(`xconda-planning/marketing/mhw-articles.json`)의 `status: Published` 를 그대로 믿지 않고,
허브가 실제로 받아들일 수 있는지 확인한 결과입니다. **이 결과는 아무것도 게시하지 않습니다.**

| # | 글 | 승인 | 영어 페이지 | 게이트 |
|---|---|---|---|---|
| 1 | New to AI Video? Start in This Order | ✅ | 없음 | ✅ 통과 |
| 2 | From One Scenario to a Finished Video | ✅ | 있음 | ✅ 통과 |
| 3 | 7 Steps to Cut-by-Cut Storyboards with FLEXBOARD (AI Video Production Course EP.03) | ✅ | 있음 | ✅ 통과 |

## ai-video-beginner-guide

- 제목: New to AI Video? Start in This Order
- 지금 공개 주소: https://www.xconda.ai/hub/post/ai-video-beginner-guide/
- 대시보드 hubUrl: https://hub.xconda.ai/en/post/ai-video-beginner-guide/ **(옛 표기)**
- 영어 페이지: 없음(신규)
- 변환된 블록: 328개 · 이미지 33개

**경고**

- ⚠️ hubUrl 이 공개 주소가 아닙니다(옛 표기): https://hub.xconda.ai/en/post/ai-video-beginner-guide/ → https://www.xconda.ai/hub/post/ai-video-beginner-guide/
- ⚠️ 영어 페이지가 아직 없습니다 — 승인만으로는 사이트에 나타나지 않습니다
- ⚠️ 이미지 33개는 노션 파일 블록이라 URL 이 없습니다 — 자동 반영 불가(사람이 업로드해야 함)
- ⚠️ 허브가 모르는 태그를 문단으로 풀었습니다: <br>

## scenario-to-final-video

- 제목: From One Scenario to a Finished Video
- 지금 공개 주소: https://www.xconda.ai/hub/post/scenario-to-final-video/
- 대시보드 hubUrl: https://hub.xconda.ai/en/post/scenario-to-final-video/ **(옛 표기)**
- 영어 페이지: 있음(교체) — en/post/
- 변환된 블록: 93개 · 이미지 14개

**경고**

- ⚠️ 이미 영어 항목이 있습니다(content/i18n/en.json → post/scenario-to-final-video) — --write 시 교체됩니다
- ⚠️ hubUrl 이 공개 주소가 아닙니다(옛 표기): https://hub.xconda.ai/en/post/scenario-to-final-video/ → https://www.xconda.ai/hub/post/scenario-to-final-video/
- ⚠️ 이미 영어 페이지가 있습니다 — 반영하면 내용만 교체됩니다
- ⚠️ 이미지 14개는 노션 파일 블록이라 URL 이 없습니다 — 자동 반영 불가(사람이 업로드해야 함)
- ⚠️ 허브가 모르는 태그를 문단으로 풀었습니다: <br> <columns> <column>

## flexboard-storyboard-guide

- 제목: 7 Steps to Cut-by-Cut Storyboards with FLEXBOARD (AI Video Production Course EP.03)
- 지금 공개 주소: https://www.xconda.ai/hub/guide/flexboard-storyboard-guide/
- 대시보드 hubUrl: https://hub.xconda.ai/en/post/flexboard-storyboard-guide/ **(옛 표기)**
- 영어 페이지: 있음(교체) — en/guide/
- 변환된 블록: 77개 · 이미지 12개

**경고**

- ⚠️ 이미 영어 항목이 있습니다(content/i18n/en.json → guide/flexboard-storyboard-guide) — --write 시 교체됩니다
- ⚠️ seoDescription 164자 (권장 160자)
- ⚠️ hubUrl 이 공개 주소가 아닙니다(옛 표기): https://hub.xconda.ai/en/post/flexboard-storyboard-guide/ → https://www.xconda.ai/hub/guide/flexboard-storyboard-guide/
- ⚠️ 이미 영어 페이지가 있습니다 — 반영하면 내용만 교체됩니다
- ⚠️ 이미지 12개는 노션 파일 블록이라 URL 이 없습니다 — 자동 반영 불가(사람이 업로드해야 함)
- ⚠️ 허브가 모르는 태그를 문단으로 풀었습니다: <br> <columns> <column>

## 반영 순서 (사람이 하는 일)

1. `content/i18n/en.json › entries["post/<slug>"]` 에 게이트 통과분을 넣습니다(`--write` 로 조각 생성).
2. 이미지 33장 등 노션 파일 블록은 **사람이 업로드**해야 합니다(현재 자동 반영 불가).
3. `npm run build` → 생성 페이지·사이트맵에 영어 주소가 생깁니다.
4. `npm run audit:en` 으로 404 목록에서 빠졌는지 확인합니다.
5. 노션 `Published` 체크·대시보드 승인과 **무관**하게, 영어는 위 1~3을 거쳐야 사이트에 나옵니다.

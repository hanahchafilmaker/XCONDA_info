# 현재 가이드 색인 전환 — 개발 요청 정리 (2026-11-30)

- 대상: `www.xconda.ai` 프록시 담당 개발자 · 허브(차 PD)
- 근거: `XCONDA 허브 검색 색인 점검 결과`(2026-11-30) + 같은 날 실측
- 허브 쪽 조치(이 저장소): **완료** — 현재 가이드 96개를 색인 대상으로 전환
  (canonical · hreflang · description · JSON-LD · 사이트맵 101개). 아래는 허브 코드로 바꿀 수 없는 것들입니다.

---

## 0. 먼저: 무엇이 바뀌었나 (허브 쪽)

| 항목 | 이전 (2026-11-18 ~ 11-30) | 지금 |
| --- | --- | --- |
| `assets/guides/current/**` 101개 | `noindex, follow` | **색인 대상** (robots 메타 없음) |
| canonical | 없음 | 페이지마다 자기 자신 |
| hreflang | 없음 | `ko` · `en` · `ja` · `zh-Hans` · `x-default`(ko) |
| description | 80/100 없음 | 101/101 (표지 부제 / 본문 첫 문단) |
| 공유 카드 | 없음 | `assets/img/og/lang/<lang>-guide.png` + og/twitter |
| 구조화 데이터 | 없음 | Article (+ h2 2개 이상이면 HowTo) |
| `sitemap.xml` | 217개 | **318개** (+101: 문서 96 + 언어별 색인 4 + 루트 색인 1) |
| `llms.txt` 툴 사용법 | 노션 가이드 3개 | + 현재 가이드(한국어 20개까지, 나머지는 사이트맵 안내) |
| `manuals/` (날짜별 보관본) | noindex | **그대로 noindex** — 점검 보고서에서 "의도" 판정된 항목 |

주소는 **하나**입니다: `https://hub.xconda.ai/assets/guides/current/<lang>/<slug>.html`
(언어 접두사 없음). 앱이 여는 주소와 같습니다.

---

## 1. `/hub/assets/*` 프록시 규칙 (가장 급함 · 2026-11-17 부터 요청 중)

현재 `https://www.xconda.ai/hub/assets/…` 는 **200 + 앱 셸 HTML** 을 돌려줍니다(이미지 자리에 HTML).
그래서 영어 가이드를 `www.xconda.ai/hub/…` 주소로 캐노니컬할 수 없어, **허브 자산 주소**를
정본으로 두었습니다. 규칙 하나만 열어 주세요:

```
들어오는 주소                        → 가져올 곳
https://www.xconda.ai/hub/assets/…  →  https://hub.xconda.ai/assets/…
(그 밖의 /hub/<경로> 규칙은 그대로)
```

열리면 `src/content/currentGuides.js` › `currentGuideUrl()` 한 줄로 영어 가이드 캐노니컬을
`www.xconda.ai/hub/assets/...` 로 옮길 수 있습니다(현재는 옮기면 404).

확인:

```bash
curl -I https://www.xconda.ai/hub/assets/guides/current/en/image.html
# 기대: 200, content-type: text/html
curl -I https://www.xconda.ai/hub/assets/img/og/lang/en-guide.png
# 기대: 200, content-type: image/png (지금은 text/html)
npm run proxy:check
```

## 2. 영어 옛 주소 → 새 주소 301

`hub.xconda.ai/en/assets/*` 는 **Worker 예외**(`pass:assets`)입니다. 지금은 그 경로에
가이드 파일이 원래 없어서 404 이고, **영향은 없습니다**(우리가 쓰지 않는 주소).
다만 3번 규칙을 넣으실 때 함께 보시면 좋습니다:

```
hub.xconda.ai/en/assets/*  →  301  https://hub.xconda.ai/assets/*   (경로 유지)
```

즉 `pass:assets` 를 없애고 `/en/` 접두사만 떼어 허브 자산으로 보내는 것입니다.
이렇게 하면 혹시 남아 있는 옛 링크(11-18 이전 문서·외부 공유)도 살아납니다.
`hub-redirect-worker/worker.js` 는 이 변경을 **아직 반영하지 않았습니다**(테스트가 `pass:assets` 를 고정).
적용하실 거면 알려 주세요 — 허브 쪽에서 Worker·테스트를 함께 고치겠습니다.

## 3. Search Console 재수집 요청 (허브 담당)

- `https://hub.xconda.ai/sitemap.xml` 재제출(318개)
- 색인이 풀린 가이드 주소를 **URL 검사 → 색인 요청** (우선순위: ko 24개 → en 24개 → ja·zh)
- `www.xconda.ai` 쪽 GSC 속성에서 `/hub/assets/*` 가 HTML 로 잡히는지 확인(위 1번이 원인)
- robots.txt 에는 사이트맵 주소가 이미 있습니다: `Sitemap: https://hub.xconda.ai/sitemap.xml`
- 사이트맵은 **허브 호스트 주소만** 담습니다. 영어 가이드도 `hub.xconda.ai/assets/…` 이므로
  허브 사이트맵에 함께 들어갑니다(www 프록시 사이트맵에는 넣지 않음 — 규칙 1번이 열린 뒤 재검토)

## 4. 캐시·헤더 (변경 없음, 재확인)

- `/hub/*` HTML 캐시 TTL ≤ 600초, 자산 ≤ 3600초 (`npm run hub:headers`)
- `/hub/*` 응답에 `x-robots-tag: noindex` 를 붙이지 말아 주세요(허브 페이지 전체가 색인에서 빠집니다)
- `www` robots.txt 의 `Sitemap:` 줄은 `https://www.xconda.ai/hub/sitemap.xml` 유지

## 5. 검증 명령 (허브 저장소)

```bash
npm run test:unit                    # 404+ 테스트 (가이드 색인 회귀 포함)
node scripts/refresh-current-guides.mjs --check   # 가이드 head 가 규칙과 어긋나면 실패
npm run proxy:check                  # /hub/assets/* 포함
npm run hub:headers
```

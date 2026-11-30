# `xconda.ai` → Cloudflare 이전 — 진행 현황 · 2026-11-30

- 기준: 2026-11-30 12:17 (슬랙 `#…` 태윤 님 ↔ 차하나 님 대화) · 오늘 날짜 2026-11-30
- **2026-11-30 갱신(태윤 님 회신 2건)**: ① Web Analytics 는 "사용 안 함" 인데도 수집 흔적이 있어
  **Cloudflare 규칙으로 강제 차단**, ② 프록시 쪽 `x-hub-origin-key` 출력 확인 → §4-1 · §6-2 참고
- 이 문서는 **현황 기록 + 남은 순서 + 답변 문안**입니다. 레코드 값 원본은
  [`xconda-ai-dns-inventory-20261126.md`](xconda-ai-dns-inventory-20261126.md), 한 장 지시서는
  [`taeyun-dns-migration-instructions-20261126.md`](taeyun-dns-migration-instructions-20261126.md) 입니다.

---

## 1. 지금까지 (완료)

| 일시 | 한 일 | 주체 |
|---|---|---|
| 2026-11-26 | Route 53 내보내기 + 권한 NS 실측 대조 — **레코드 23개, 빠진 것 0** (`xconda-ai-dns-inventory-20261126.md`) | 저희 |
| 2026-11-27 | `media`·`ml`·`em3890` 전부 **회색 CNAME 이관** 확정(태윤 회신) · 전 레코드 회색 구름 방침 확정 | 태윤 ↔ 저희 |
| 2026-11-27 | 요청서·지시서에 확정 반영 후 슬랙 안내 | 저희 |
| 2026-11-30 12:10 | **1) Cloudflare 에 `xconda.ai` 존 생성 + 레코드 전부 회색 구름 입력 · 2) 후이즈에서 NS 교체 — 둘 다 완료** | 태윤 |
| 2026-11-30 12:14 | 태윤 → 저희 **읽기 권한 초대**(`xconda.ai` 한정, 이메일 `wjwn93@gmail.com`) — 배포는 불가(읽기 전용) | 태윤 |
| 2026-11-30 12:17 | 초대 이메일 전달 완료 | 저희 |

확정 사항(이전과 동일):

- 23개 레코드 **전부 회색 구름**으로 이관 완료(주황 구름 0개)
- `hub` 호스팅은 **GitHub Pages 그대로** — Pages 이전 안 함. DNS만 연결 + Worker로 `/en`만 넘김
- 301 대상은 **`hub.xconda.ai/en` · `/en/*` 두 주소뿐** (ko/ja/zh/assets 등 그 외 전부 해당 없음)
- **Web Analytics 안 씀** — 허브는 GA4만 사용 (2026-11-30 규칙으로 강제 차단 확인, §4-1)
- DNSSEC 끄기 유지 · Route 53 존은 **최소 2주 보관**(롤백 = NS를 Route 53 값으로 되돌리기)
- `ml.xconda.ai` 는 이전 전부터 **503** — 이전 후에도 503이면 정상(롤백 사유 아님)

## 2. 아직 안 끝난 것 (남은 순서)

| # | 할 일 | 담당 | 비고 |
|---|---|---|---|
| 3 | Cloudflare **NS 전파 확인** (최대 24~48h, 후이즈 안내) | 태윤 | 전파 전에는 Cloudflare 경유 실측 결과가 혼재할 수 있음 |
| 4 | 이전 후 검증: `npm run hub:headers`(실패 0) · `npm run proxy:check`(`www.xconda.ai/hub/` 200) · `dns-before/after.txt` diff(빠진 레코드 0) | 저희 | **전파 끝난 뒤** 실행. 여기서는 실측 불가(아웃바운드 제한) |
| 5 | **`hub` 를 주황 구름 + SSL/TLS `Full`** 로 전환 | 태윤 (저희 확인 후) | §3-2 참고. 301 이 아니라 "관찰 점검이 가능한 상태" 만들기 |
| 6 | Worker를 **`MODE = "observe"`** 로 배포 (첨부 `hub-redirect-worker/`) + `ORIGIN_KEY` 를 Worker 시크릿으로(`npx wrangler secret put ORIGIN_KEY`) | 태윤 | 값은 저희가 DM 으로 생성·전달(§5) |
| 6' | 제품 사이트 프록시(`www`)가 `/hub/*` 요청에 **`x-hub-origin-key: <ORIGIN_KEY>` 헤더** 붙이도록 설정 | 태윤(제품 사이트 측) | **2026-11-30 확인 완료 — 출력됨**(태윤 님 회신). 켜면 이 헤더로 무한 반복을 막습니다 |
| 7 | `npm run redirect:check` → 관찰 단계에서 **"켜도 안전합니다"** 확인 | 저희 | observe 에서는 301이 안 나갑니다 |
| 8 | `MODE = "on"` 배포 → 재점검 전부 ✅ | 태윤 (저희 확인 후) | **이 순서를 건너뛰면 안 됨** |
| 9 | `_github-pages-challenge-hanahchafilmaker.hub` TXT 추가 (GitHub 도메인 인증) | 저희 | 미설정 — `hub` 가 사실상 아무 GitHub 계정에게나 열려 있는 상태. §6 |
| 10 | (2주쯤 뒤) Search Console 에서 `hub.xconda.ai/en/` 색인이 `www.xconda.ai/hub/` 로 넘어갔는지 확인 | 저희 | `MODE=on` 후 2~4주 |

## 3. 태윤 님 질문 → 답변 (2026-11-30 12:14 메시지 기준)

### 3-1. "관찰 모드 점검 시 어떤 주소로 하시나요?"

**주소는 `https://hub.xconda.ai/en/`** 입니다(케이스별 세부는 `npm run redirect:check` 가 알아서 돌립니다:
`/en/` · 끝 슬래시 없는 `/en` · 글 주소 · `/en/assets/*` · `/`, `/ja/`, `/zh/` 가 Worker를 안 타는지도 함께 봅니다).

다만 **회색 구름인 지금은 그 주소로 점검해도 Worker가 안 보입니다.** Worker 라우트(`hub.xconda.ai/en`,
`/en/*`)는 `hub` 레코드를 프록시(주황 구름)로 바꾼 요청에만 적용되기 때문입니다. 회색 상태에서 배포해 두면
요청 0건 → `redirect:check` 는 "Worker가 보이지 않습니다"(응답에 `x-hub-redirect` 헤더 없음)로 끝납니다.

그래서 실제 순서는 **`hub` 주황 전환(SSL `Full`) → Worker `observe` 배포 → 저희가 `hub.xconda.ai/en/` 으로 관찰 점검** 입니다.

### 3-2. "hub를 주황 전환 + SSL Full 켜도 문제 없다는 거 말씀해주시면 제가 바꿀게요"

**네, `hub` 하나만 주황 구름 + SSL/TLS `Full` 로 켜셔도 됩니다.** 단 두 가지 조건을 같이 말씀드립니다:

1. **NS 전파가 끝난 뒤**, `https://hub.xconda.ai/` 가 Cloudflare 경유로 **200** 으로 열리는 것을 확인하고 켜 주세요.
   (전파 전이면 아직 Route 53 → GitHub Pages 로 가거나 혼재 상태라 결과 해석이 헷갈립니다.)
2. 켜실 때 **`MODE = "observe"` 로 Worker 를 먼저 배포**해 주세요. observe 는 301을 내보내지 않으므로,
   이 순서에서는 무한 반복이 절대 생기지 않습니다. 301(`MODE = "on"`)은 저희가 관찰 점검으로
   "켜도 안전합니다" 를 확인한 뒤에만 부탁드릴게요.

(참고) `hub` 만 주황이고 apex·`www`·`media`·`ml` 등 나머지 22개는 전부 회색이므로 다른 서비스에는 영향이 없습니다.
호스팅은 GitHub Pages 그대로라 가이드 문서(`/assets/guides/*.html`)의 CORS·주소·화면 삽입 관련 헤더도 그대로 유지됩니다.

### 3-3. "Worker 폴더 보내주시면 관찰 모드로 올릴게요"

- 보내드릴 폴더: `hub-redirect-worker/` (`worker.js` · `wrangler.toml` · `README-태윤용.md`)
  — 전송용 zip: `deliveries/hub-redirect-worker-20261130.zip`
  (저장소에는 올리지 않습니다 · `.gitignore` 처리. 다시 만들 때:
  `zip -qr deliveries/hub-redirect-worker-20261130.zip hub-redirect-worker` — 안에 시크릿 없음)
- **시크릿은 이 폴더에 없습니다.** `ORIGIN_KEY` 는 저희가 만들어 **DM으로** 따로 보내드립니다.
- 배포는 `npx wrangler deploy` 한 번이면 됩니다(`MODE = "observe"` 그대로). **on 은 저희 확인 후에.**
- 자세한 배포 순서·하지 말 것·롤백은 폴더 안의 `README-태윤용.md` 한 장에 적어 두었습니다.

## 4. 주의 사항 · 함정 (기존 확정 사항 포함)

1. **Cloudflare Web Analytics 를 켜지 마세요.** 허브는 GA4만 씁니다. 이중 집계를 만들지 않습니다.
   (대시보드에서 `hub` 존 추가 시 "automatic Web Analytics" 토글이 켜져 있으면 꺼 주세요.)
   - **2026-11-30 — 토글은 "사용 안 함" 인데도 수집 흔적이 남아 있어(존 추가 시 자동 주입된 것)**
     태윤 님이 **Cloudflare 규칙으로 강제 차단**했습니다. 이제 Web Analytics 는 꺼진 상태입니다.
   - 확인 방법: 브라우저 개발자도구 Network 에서 `cloudflareinsights.com/cdn-cgi/rum` · `beacon.min.js`
     요청이 **0건**이어야 합니다(허브 HTML 에는 이 스크립트가 없습니다 — 저장소 전체 검색 0건).
   - ⚠️ 이 차단은 **`hub` 존(그리고 존 전체 규칙)** 에만 적용됩니다. 나중에 제품 사이트(`www`)의
     Web Analytics 를 따로 켜 두었다면 그건 별개이니, GA4 와 이중 집계가 나지 않는지 www 쪽도 확인하세요.
2. **주황 구름은 `hub` 하나만.** 다른 레코드 주황 전환 금지:
   - `_acme-challenge_*` 4건 · `_3bcc…` · `_d5f4…` (인증서 검증) → 주황이면 **60~90일 뒤 조용히 갱신 실패**
   - `s1`/`s2._domainkey` · `em3890` (SendGrid 3종) → 메일 인증 깨짐
   - apex·`www`·`test` A · `fah-claim` TXT → 제품 사이트/테스트 사이트 깨짐
   - `media`(CloudFront) · `ml`(ALB, **원래부터 503**) → 회색 유지
3. `apex` 를 주황으로 켜면 GCLB 인증서와 충돌할 수 있습니다 — 회색 유지.
4. **DNSSEC 는 이번에 켜지 마세요** (DS 레코드 없음 상태).
5. `Route 53` 존은 지우지 마세요 — 최소 2주 보관. 롤백 = NS 를 Route 53 값(`ns-1548.awsdns-01.co.uk` 등 4개)으로 되돌리기.
6. NS 전파 중에는 8.8.8.8 기준으로도 혼재 응답이 나올 수 있으니, 확인은 **전파 완료 후**에 의미가 있습니다.
7. `x-hub-redirect` **응답 헤더를 지우지 마세요** — `npm run redirect:check` 가 이 헤더로 단계를 판정합니다.
8. 프록시(제품 사이트)는 원본 응답을 5~10분 캐시합니다. 점검 스크립트는 주소마다 캐시 무효 쿼리를 붙입니다.
9. **대외 전달 링크 권한은 "뷰어" 까지만.** 2026-11-30 확인 결과, Worker zip(`deliveries/hub-redirect-worker-20261130.zip`)과
   상위 폴더 `hub자료` 가 **"링크가 있는 모든 사용자 · 편집 가능"** 으로 공유돼 있었습니다(현재 뷰어로 정정).
   편집 가능 링크는 태윤 님이 배포하기 전에 `worker.js` 를 바꿔치기할 수 있는 통로입니다 — 전달 전에
   `... 파일 → 공유 → 링크 복사` 화면에서 역할이 **뷰어**인지 확인하고, 배포 후에는 파일 체크섬을 대조합니다.
   현재 값: zip `403ec370…63e4ee` · worker.js `21fb970e…40ec32e` (전체 값은 `reports/dns/slack-reply-20261130.md`).

## 5. `ORIGIN_KEY` — 만들고 전달하는 방법 (저희 몫)

> 저장된 값은 없습니다(정상). **찾는 게 아니라 새로 만듭니다.** 값은 **DM으로만** 전달하고 저장소·문서·슬랙 채널에 적지 않습니다.

```bash
# 임의 48바이트 키 생성 (둘 중 하나)
openssl rand -base64 48
# 또는 PowerShell:  -join ((48..122) | Get-Random -Count 32 | % {[char]$_})
```

1. 생성한 값을 **DM으로 태윤 님께** 전달 — 태윤 님은 ① 제품 사이트 프록시에 `x-hub-origin-key` 헤더로,
   ② `npx wrangler secret put ORIGIN_KEY` (Worker 시크릿)로 **같은 값**을 넣습니다.
2. 양쪽 값이 **같아야** 합니다. 다르면 켜는 순간 `/hub/` 무한 반복.
3. 넣은 뒤 `MODE = "observe"` 배포 → 저희가 §4/§3-1 점검 → "켜도 안전합니다" → 그때 `MODE = "on"`.

## 6. `_github-pages-challenge-hanahchafilmaker.hub` TXT — 아직 없음

- 지금 `hub.xconda.ai` 를 클레임 없이 GitHub Pages 에 붙여 둔 상태라, 이론상 다른 GitHub 계정이
  `hub.xconda.ai` 를 자기 것으로 인증할 수 있습니다(서브도메인 탈취 위험).
- GitHub 계정 Settings → Pages → Custom domain 에서 `hub.xconda.ai` 추가 시 발급되는
  `_github-pages-challenge-…` TXT 값을 Cloudflare DNS 에 추가하면 닫힙니다(이전 전후 언제든).
- **제가(저희 쪽) 발급·입력해야 하는 값**입니다. 아직 미완 — 이전 안정화 후 바로 처리 권장.

## 6-2. 태윤 님 회신 반영 (2026-11-30) — 그다음 할 일

| 회신 | 뜻 | 다음 동작 |
|---|---|---|
| "Web Analytics는 사용 안 함인데 어디서 새는 것 같아 **규칙으로 강제로 끔**" | 존에 자동 주입된 RUM 비컨을 차단. 허브는 이제 수집 0 | 정상입니다. GA4 만 씁니다. www 쪽도 이중 집계 없는지만 확인(§4-1) |
| "**`x-hub-origin-key` 로 출력 확인**했습니다" | 프록시가 `/hub/*` 요청에 키 헤더를 붙입니다 | **Worker 배포(§2-6) → `observe` → 관찰 점검(§2-7)으로 넘어갈 수 있습니다** |

Worker 는 아직 `MODE = "observe"` · `wrangler.toml` 의 `MODE` 기본값도 `observe` 라,
배포만 하면 301 은 나가지 않습니다. 저희가 `npm run redirect:check` 로 "켜도 안전합니다" 를
확인하기 전에는 `MODE = "on"` 으로 바꾸지 마세요(§2-8).

```bash
# 태윤 님 쪽 (한 번)
cd hub-redirect-worker
npx wrangler secret put ORIGIN_KEY     # DM 으로 받은 값
npx wrangler deploy                     # MODE = observe
```

## 7. 슬랙 회신 문안 (복사용, 2026-11-30)

```text
태윤님, 초대 감사합니다! 가입 이메일은 wjwn93@gmail.com입니다 (xconda.ai 읽기 권한만 부탁드립니다).

*Worker 폴더는 첨부로 보냅니다* (worker.js · wrangler.toml · README-태윤용.md — 시크릿 없음)
• 배포: cd hub-redirect-worker && npx wrangler secret put ORIGIN_KEY && npx wrangler deploy
• ORIGIN_KEY 값은 제가 만들어서 DM으로 따로 보내드릴게요 (주황 전환 전/후 아무 때나 주셔도 됩니다)
• MODE는 "observe" 그대로 — 저희 확인 없이 on으로 바꾸지 말아 주세요!

*관찰 점검 주소는 https://hub.xconda.ai/en/ 입니다*
근데 hub 레코드가 회색 구름인 동안은 Worker에 요청이 한 건도 안 가서, 점검은 hub를 주황 구름(SSL Full)으로 바꾸신 뒤에야 가능합니다.
말씀하신 대로 *`hub`만 주황 전환 + SSL Full 켜셔도 됩니다* — 조건은 두 가지입니다:
1) NS 전파가 끝나고 https://hub.xconda.ai/ 가 Cloudflare 경유 200으로 열리는 것을 확인하신 뒤
2) MODE = "observe" Worker를 먼저 배포해 주신 뒤
(observe는 301을 안 내보내니 이 순서에서는 무한 반복이 생기지 않습니다. 301 on은 저희가 점검으로 "켜도 안전합니다" 확인한 뒤에 부탁드릴게요)

*Cloudflare Web Analytics는 켜지 말아 주세요* — 허브는 GA4만 씁니다.
(규칙으로 강제로 꺼 주셔서 감사합니다! 이제 허브는 GA4만 집계합니다.)

*`x-hub-origin-key` 헤더 확인해 주셔서 감사합니다* — 이제 Worker를 observe로 배포하시면 됩니다.
배포만 하시면 301은 안 나가고, 저희가 redirect:check로 "켜도 안전합니다" 확인한 뒤에만 on으로 부탁드릴게요.

배포 끝나면 알려 주세요! 그리고 Route 53 존은 2주만 그대로 두시면 됩니다(롤백 대비).
감사합니다!
```

## 8. 이 문서에서 확인하지 못한 것 (정직한 한계)

- 이 샌드박스에서는 `xconda.ai` 실측(네임서버 전파 여부, 헤더, 200 여부)이 **불가능**합니다
  (아웃바운드가 GitHub/npm/PyPI 로만 제한). 전파·200·헤더 확인은 태윤 님/저희 네트워크에서 실행해야 합니다.
- 후이즈 NS 반영은 최대 24~48h(후이즈 안내 기준, 저번에도 하루 정도 걸렸다고 하셨습니다).
- 위 "완료" 표시는 태윤 님의 슬랙 회신(12:10 "1,2번 전부 완료했습니다")을 기록한 것이며,
  저희가 독립적으로 검증한 결과가 아닙니다 → **검증은 §2 #4 절차로**.

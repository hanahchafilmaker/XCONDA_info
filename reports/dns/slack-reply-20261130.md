# 슬랙 회신 — 태윤 님 (2026-11-30, 복사용)

- 채널/DM: `@태윤` (큐브베리원) · 슬랙은 `*굵게*`만 지원하므로 `**` 미사용
- 내용: 읽기 초대 감사 → Worker 폴더 첨부 → ORIGIN_KEY DM 예정 → observe 점검 주소 안내 → hub 주황+SSL Full 승인(조건 2개) → Web Analytics 끄기 → Route 53 존 보관

```text
태윤님, 초대 감사합니다!

• 읽기 권한 이메일: wjwn93@gmail.com (xconda.ai 한정이면 충분합니다)
• Worker 폴더 첨부합니다 (worker.js · wrangler.toml · README-태윤용.md — 시크릿 없음)
  배포: cd hub-redirect-worker && npx wrangler secret put ORIGIN_KEY && npx wrangler deploy
  MODE는 "observe" 그대로 부탁드립니다 — 저희 확인 전엔 on으로 바꾸지 마세요!
• ORIGIN_KEY 값은 제가 만들어서 DM으로 따로 보내드릴게요
  (제품 사이트 프록시 x-hub-origin-key 헤더 + Worker 시크릿에 같은 값)

• 관찰 점검 주소: https://hub.xconda.ai/en/
  근데 hub가 회색 구름인 동안은 Worker에 요청이 한 건도 안 가서 점검이 안 됩니다.
  hub를 주황 구름 + SSL Full로 바꾸신 뒤에야 가능해요.

• hub만 주황 전환 + SSL Full 켜셔도 됩니다! 단 두 가지만 조건입니다:
  1) NS 전파가 끝나고 https://hub.xconda.ai/ 가 Cloudflare 경유 200으로 열린 뒤
  2) observe Worker를 먼저 배포한 뒤
  (observe는 301을 안 내보내니 이 순서에선 무한 반복이 생기지 않아요.
   MODE="on"은 저희가 점검으로 "켜도 안전합니다" 확인한 뒤에 부탁드릴게요)

• Cloudflare Web Analytics는 켜지 말아 주세요 — 허브는 GA4만 씁니다
• Route 53 존은 2주만 그대로 두시면 됩니다 (롤백 대비)

배포 끝나면 알려 주세요! 감사합니다 :pray:
```

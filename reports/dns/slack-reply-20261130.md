# 슬랙 회신 — 태윤 님 (2026-11-30, 복사용)

## 초간단 버전 (더 요약)

```text
태윤님, 감사합니다!
• 읽기 초대: wjwn93@gmail.com
• Worker 폴더 첨부 — MODE="observe" 그대로 배포해 주세요 (on은 저희 확인 후)
• ORIGIN_KEY는 제가 만들어서 DM으로 따로 드릴게요
• 관찰 점검 주소: https://hub.xconda.ai/en/ — 단, hub가 회색 구름인 동안은 Worker에 요청이 안 갑니다
• hub만 주황 + SSL Full 켜셔도 됩니다! 단, NS 전파 확인 후 hub 200 확인 + observe Worker 배포 이후에요
• Web Analytics는 켜지 말아 주세요 (GA4만 씁니다)
```

## 표준 버전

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

## 최종판 — 읽기 권한 확인 + 드라이브 전달 반영 (복사용)

```text
태윤님, 읽기 권한 잘 받았습니다 감사합니다!

• Worker 폴더는 구글드라이브에 올려뒀습니다 (첨부 대신 링크로) ↓
  https://drive.google.com/file/d/1bvyQ9QN_eshYePLcG-kOUDcE-71yBu4C/view?usp=drivesdk
  (worker.js · wrangler.toml · README-태윤용.md / 시크릿 없음)
  MODE는 "observe" 그대로 배포해 주시고, on으로는 바꾸지 말아 주세요!

• ORIGIN_KEY는 제가 만들어서 DM으로 따로 드릴게요
  읽기 권한으로는 제가 Worker에 못 넣으니, 태윤님이 두 곳에 같은 값으로 넣어주세요:
  1) 제품 사이트 프록시에 x-hub-origin-key 헤더
  2) Worker 시크릿 (npx wrangler secret put ORIGIN_KEY)

• 관찰 점검 주소: https://hub.xconda.ai/en/
  단, hub가 회색 구름인 동안은 Worker에 요청이 한 건도 안 가서 점검은 불가능합니다.
  hub를 주황 구름 + SSL Full로 바꾸신 뒤에야 가능해요.

• hub만 주황 전환 + SSL Full 켜셔도 됩니다! 단 두 가지 조건:
  1) NS 전파가 끝나고 https://hub.xconda.ai/ 가 Cloudflare 경유 200으로 열린 뒤
  2) observe Worker를 먼저 배포한 뒤
  (observe는 301을 안 내보내니 이 순서에선 무한 반복이 안 생겨요.
   MODE="on"은 저희가 점검으로 "켜도 안전합니다" 확인한 뒤에 부탁드릴게요)

• Cloudflare Web Analytics는 켜지 말아 주세요 — 허브는 GA4만 씁니다
• Route 53 존은 2주만 그대로 두시면 됩니다 (롤백 대비)

배포 끝나면 알려 주세요! 감사합니다 :pray:
```

## 최종판 v2 — 태윤 님 회신 2건 반영 (2026-11-30, 복사용)

> v2 변경점: ① Web Analytics 규칙 차단 감사 ② `x-hub-origin-key` 확인 감사 + 다음 단계 안내
> ③ **드라이브 링크 권한 정정**(아래 '보안 정정' 참고 — 이전에 보낸 링크가 **편집 가능**이었습니다)

```text
태윤님, 두 가지 다 확인했습니다 감사합니다!

① Web Analytics — 규칙으로 강제 차단해 주셔서 감사합니다. 대시보드 토글이 "사용 안 함"인데도
   수집 흔적이 남는 건 존 추가 때 자동 주입되는 RUM 비컨 때문이었습니다.
   이제 허브는 GA4만 씁니다. (혹시 www 쪽 Web Analytics를 따로 켜두셨다면 그건 별개이니
   GA4와 이중 집계가 없는지만 한 번 봐주세요.)

② x-hub-origin-key 헤더 출력 확인 — 감사합니다! 이제 Worker를 observe로 배포하시면 됩니다.
   배포만 하시면 301은 안 나가고, 저희가 redirect:check로 "켜도 안전합니다" 확인한 뒤에만 on으로 부탁드릴게요.

*보안 정정 — 먼저 확인 부탁드립니다*
   드라이브에 올려둔 Worker 폴더 링크가 처음에 "링크가 있는 모든 사용자 · 편집 가능"으로 되어 있었습니다.
   (제 실수입니다.) 지금은 파일과 상위 폴더 모두 "뷰어"로 바꿔 두었습니다.
   이미 링크를 다른 곳에 공유하셨다면 알려 주세요 — 파일을 새로 올리겠습니다.
   배포 전에 파일이 맞는지 이 체크섬으로 확인하실 수 있습니다:
     zip  sha256  403ec370925f290a6d615166d73ec201941f12ddd9722e91a6632133df63e4ee
     worker.js    21fb970eb822373cac62ddc0d9f9fc8b1cf1336e88f8d4a9eff2e2cb240ec32e
     wrangler.toml cee362767b3066e0e148d1a683038cb715dfe61a8f9e9ad858fa5d8e27a2f460
   (PowerShell: Get-FileHash .\hub-redirect-worker-20261130.zip -Algorithm SHA256)
   폴더 안에 ORIGIN_KEY 실제 값은 없습니다 — 그건 DM으로 따로 보냅니다.

남은 순서는 그대로입니다:
   NS 전파 확인 → https://hub.xconda.ai/ 가 200으로 열리는지 → hub만 주황 + SSL Full →
   observe Worker 배포 → 저희 점검 → 그때 on

Route 53 존은 2주만 그대로 두시면 됩니다 (롤백 대비). 감사합니다!
```

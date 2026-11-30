# 슬랙 보고 — xconda.ai Cloudflare 이전 · hub /en 301 준비 (2026-11-30, 복사용)

## 팀 보고용 (내부 채널)

```text
[수정사항 보고] xconda.ai Cloudflare 이전 · 허브 /en 301 준비 (11/30)

*완료*
• 태윤 님이 1·2단계 완료 — Cloudflare에 xconda.ai 존 생성 + 레코드 23개 전부 회색 구름(DNS only) 입력 + 후이즈 NS 교체 (11/30 12:10)
• Worker 배포용 폴더를 구글드라이브(hub자료)에 올렸습니다 — 시크릿 없음 확인. 링크: https://drive.google.com/file/d/1bvyQ9QN_eshYePLcG-kOUDcE-71yBu4C/view?usp=drivesdk
• 태윤 님 질문 답변 정리(observe 점검 주소 hub.xconda.ai/en/ · hub만 주황+SSL Full 조건부 승인 · ORIGIN_KEY는 DM으로 양쪽(제품 사이트 프록시 / Worker 시크릿)에 같은 값 설정 · Web Analytics 끄기)
• 문서 반영 — 이전 현황판(reports/dns/migration-status-20261130.md), 태윤 인수인계 README, 지시서·핸드오프 갱신, 배포 가능 플래그 true 로 바꾸고 테스트 28/28 통과
• PR #186 · #188 머지 완료

*남은 순서 (확정)*
1) NS 전파 대기 (최대 24~48h, 후이즈 안내)
2) https://hub.xconda.ai/ 200 확인 → hub만 주황 구름 + SSL Full 전환
3) Worker를 MODE=observe 로 배포 → 저희가 redirect:check → "켜도 안전합니다" 확인
4) 그때서야 MODE=on 배포 (www.xconda.ai/hub/ 무한 반복 방지)
5) 2~4주 뒤 Search Console 에서 hub.xconda.ai/en/ 색인이 www.xconda.ai/hub/ 로 넘어갔는지 확인

*주의*
• hub 가 회색 구름인 동안 Worker 요청은 0건 — 서버 301은 아직 안 켜졌습니다 (지금은 canonical + 브라우저 JS 이동만)
• media(CloudFront) · ml(ALB, 원래부터 503) · SendGrid DKIM/Return-Path · ACM 검증 CNAME 은 전부 회색 유지 (바꾸면 메일/인증서 깨짐)
• Route 53 존은 2주 보관(롤백 = NS 원복) · DNSSEC 끄기 유지 · Web Analytics 미사용(GA4만)

*확인 필요*
• PR 브랜치 푸시에서 Cloudflare "Workers Builds: xconda-info-news" 체크가 failure 였습니다 (문서만 바뀐 커밋이고 직전 main 머지 때는 success).
  워커 코드는 안 건드렸고, 문서 변경이라 배포 결과물에는 영향이 없지만 — 대시보드에서 빌드 로그 한 번 봐 주세요.
```

## 초간단 버전

```text
[수정사항] xconda.ai Cloudflare 이전 1·2단계(존 생성·회색 입력·NS 교체) 완료 확인, Worker 폴더 드라이브 전달, 301 안내·문서 반영(PR #186·#188 머지).
남은 순서: NS 전파 → hub 주황+SSL Full → Worker observe 배포 → 점검 통과 → MODE=on.
주의: 아직 서버 301 안 켜짐(hub 회색 상태, Worker 요청 0건) · Web Analytics 미사용 · Route 53 존 2주 보관.
참고: 브랜치 푸시 때 Workers Builds(xconda-info-news) 체크가 failure — 문서만 바꾼 커밋이라 코드 영향 없음, 대시보드 로그 확인 필요합니다.
```

#!/usr/bin/env bash
# hub.xconda.ai/en/* → www.xconda.ai/hub/* 301 — "켜도 되는지" 한 번에 확인
#
# 태윤 님이 대시보드에서만 작업하시는 환경용입니다(레포 체크아웃·npm 불필요).
# 이 파일은 아무것도 바꾸지 않습니다 — 요청만 보내고 결과를 출력합니다.
#
# 사용법:
#   bash check-301.sh                # 기본 주소
#   bash check-301.sh https://hub.xconda.ai/ https://www.xconda.ai/hub/
#
# 판정 기준 (scripts/check-en-301.mjs 와 동일):
#   · hub.xconda.ai/en/ 응답 헤더 x-hub-redirect 가 observe*  → Worker 배포됨, 아직 301 아님
#   · www.xconda.ai/hub/ 가 200                               → 무한 반복 위험 없음
#   · ja / zh / en/assets 가 x-hub-redirect 헤더 없이 200      → 손대면 안 되는 주소 정상

set -u
HUB="${1:-https://hub.xconda.ai/}"
WWW="${2:-https://www.xconda.ai/hub/}"
STAMP="check=$(date +%s)"

# 맥/리눅스 모두 동작하도록 헤더만 소문자로 뽑습니다.
headers() {
  curl -s -o /dev/null -D - --max-time 20 -A 'xconda-hub-301-check' "$1" 2>/dev/null \
    | tr -d '\r' | tr 'A-Z' 'a-z'
}
code() { echo "$1" | awk 'NR==1{print $2}'; }
hdr() { echo "$1" | awk -v k="^$2:" 'tolower($0) ~ k {sub(/^[^:]*:[ ]*/,""); print; exit}'; }
state() { hdr "$1" "x-hub-redirect"; }
loc() { hdr "$1" "location"; }

say() { printf '%s %s\n' "$1" "$2"; }
FAIL=0

echo "── 1. Worker 가 붙었는지 ──"
H=$(headers "${HUB}en/?${STAMP}")
S=$(state "$H"); C=$(code "$H")
if [ -z "$S" ]; then
  say "❌" "${HUB}en/ 에 x-hub-redirect 헤더가 없습니다 (HTTP $C)"
  echo "   → Worker 라우트가 안 걸렸거나 hub 레코드가 회색 구름입니다."
  echo "   → Cloudflare → Workers Routes 에 hub.xconda.ai/en* 라우트가 있는지 확인하세요."
  FAIL=$((FAIL+1))
else
  say "✅" "x-hub-redirect: $S  (HTTP $C)"
fi

echo
echo "── 2. 제품 사이트가 계속 200 인지 (무한 반복 방지 · 가장 중요) ──"
W=$(headers "${WWW}?${STAMP}")
WC=$(code "$W"); WS=$(state "$W")
if [ "$WC" = "200" ]; then
  say "✅" "${WWW} → 200"
  if [ -n "$WS" ]; then say "ℹ️" "프록시 판정: $WS"; fi
else
  say "❌" "${WWW} → HTTP $WC"
  echo "   → 이 상태로 MODE=on 을 켜면 /hub/ 가 무한 반복으로 멈춥니다. 켜지 마세요."
  FAIL=$((FAIL+1))
fi

echo
echo "── 3. 건드리면 안 되는 주소 ──"
for P in "ja/" "zh/" "en/assets/img/logo/xconda-mark.svg"; do
  R=$(headers "${HUB}${P}")
  RC=$(code "$R"); RS=$(state "$R")
  if [ "$RC" = "200" ]; then
    if [ -n "$RS" ]; then say "⚠️" "${HUB}${P} → 200 이지만 Worker 를 탔습니다 ($RS)"; else say "✅" "${HUB}${P} → 200 (Worker 안 탐)"; fi
  else
    say "⚠️" "${HUB}${P} → HTTP $RC"
  fi
done

echo
if [ "$FAIL" -gt 0 ]; then
  echo "결론: 아직 켜지 마세요 ($FAIL 건 실패). 위 안내를 먼저 처리해 주세요."
  exit 1
fi
echo "결론: 켜도 되는 상태로 보입니다."
echo "      → MODE 를 \"observe\" 에서 \"on\" 으로 바꿔 배포해 주세요."
echo "      → 그 뒤 이 스크립트를 한 번 더 돌려 '301 이 실제로 나가는지' 확인합니다."

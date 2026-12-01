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
#   · x-hub-redirect 에 blocked: 가 있으면 우회 미설정 — 켜도 301 이 안 나감 (사이트는 안전)
#     → ORIGIN_KEY 시크릿 또는 BYPASS_FORWARDED_HOSTS 를 먼저 설정하세요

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
elif printf '%s' "$S" | grep -q 'blocked:'; then
  say "❌" "x-hub-redirect: $S  (HTTP $C)"
  echo "   → Worker 가 301 을 내지 않고 있습니다 (우회 설정이 없거나 프록시가 키를 안 보냄)."
  echo "   → ORIGIN_KEY 시크릿 또는 BYPASS_FORWARDED_HOSTS 를 먼저 설정하세요."
  echo "   → 지금은 사이트가 안전하지만(301 이 안 나가서) 리다이렉트도 안 됩니다."
  FAIL=$((FAIL+1))
else
  # ★ 2026-12-01 수정: xfh= 는 프록시가 x-forwarded-host 를 붙였는지입니다.
  #    xfh=- 는 "프록시 표식이 없다"는 뜻이고, 이때 Worker 는 ORIGIN_KEY 로만
  #    프록시를 구분합니다. curl 에는 그 키가 없으므로 **여기서 확인할 수 없습니다.**
  #    확인 없이 "켜도 된다"고 말하면 안 됩니다.
  XFH=$(printf '%s' "$S" | sed -n 's/.*xfh=\([^;]*\).*/\1/p')
  say "✅" "x-hub-redirect: $S  (HTTP $C)"
  if [ -z "$XFH" ] || [ "$XFH" = "-" ]; then
    say "❌" "프록시가 x-forwarded-host 를 보내지 않습니다 (xfh=$XFH)"
    echo "   → 이 상태에서 MODE=on 은 'ORIGIN_KEY 로만' 안전합니다."
    echo "   → 그런데 이 스크립트(curl)에는 키가 없어서 확인할 수 없습니다."
    echo "   → MODE=on 으로 바꾼 뒤 반드시 새 시크릿 창에서 hub.xconda.ai/en/ 이"
    echo "     www.xconda.ai/hub/ 로 넘어가는지, 그리고 www.xconda.ai/hub/ 가"
    echo "     계속 정상인지 두 가지를 눈으로 확인하세요."
    echo "   → 하나라도 이상하면 즉시 MODE=off 로 되돌리세요 (사이트는 그대로)."
    FAIL=$((FAIL+1))
  fi
fi

echo
echo "── 2. 제품 사이트가 계속 200 인지 (무한 반복 방지 · 가장 중요) ──"
W=$(headers "${WWW}?${STAMP}")
WC=$(code "$W"); WS=$(state "$W")
if [ "$WC" = "200" ]; then
  say "✅" "${WWW} → 200"
  if [ -n "$WS" ]; then say "ℹ️" "프록시 판정: $WS"; fi
  case "$WS" in
    *blocked:no-bypass*)
      say "❌" "우회 설정이 아예 없습니다 ($WS)"
      echo "   → ORIGIN_KEY 시크릿 또는 BYPASS_FORWARDED_HOSTS 를 먼저 설정하세요."
      FAIL=$((FAIL+1))
      ;;
    *blocked:key-unverified*)
      say "❌" "프록시가 키를 안 보내고 있습니다 ($WS)"
      echo "   → 제품 사이트 프록시에 x-hub-origin-key 헤더가 붙는지 확인하세요."
      FAIL=$((FAIL+1))
      ;;
  esac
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
echo "      ⚠️ 단, 프록시가 x-forwarded-host 를 안 보내면(xfh=-) 사람 눈으로 한 번 더"
echo "         확인해야 합니다. 위 1번 항목 안내를 읽어 주세요."

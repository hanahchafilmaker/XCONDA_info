/**
 * XCONDA허브 · 영어 예전 주소 301 (Cloudflare Worker)
 * ---------------------------------------------------------------
 *   hub.xconda.ai/en/*  →  301  →  www.xconda.ai/hub/*
 *
 * 왜 Worker 인가: hub.xconda.ai 는 GitHub Pages 라 서버 301 을 낼 수 없습니다.
 * hub.xconda.ai 앞에 Cloudflare 프록시(주황 구름)를 두고 이 Worker 를 `/en` · `/en/*` 에만 겁니다.
 *
 * ⚠️ 무한 반복 주의
 *   www.xconda.ai/hub/* 는 hub.xconda.ai/en/* 를 **가져다 보여 주는** 프록시입니다.
 *   그 "가져오는 요청"까지 301 하면 /hub/ → /en/ → /hub/ … 로 영어 허브 전체가 멈춥니다.
 *   그래서 프록시 요청은 아래 둘 중 하나로 알아보고 **그대로 통과**시킵니다.
 *     1) 요청 헤더 `x-hub-origin-key` 가 ORIGIN_KEY 와 같다        (권장)
 *     2) 요청 헤더 `x-forwarded-host` 가 BYPASS_FORWARDED_HOSTS 에 있다
 *   이 헤더는 보안 장치가 아닙니다(통과해도 지금 공개된 페이지가 보일 뿐). 반복을 막는 표식입니다.
 *
 * 환경 변수 (wrangler.toml [vars] · 비밀값은 `wrangler secret put`)
 *   MODE                    "observe"(기본) | "on" | "off"
 *                           observe = 301 을 내지 않고 "냈을 것"만 응답 헤더로 알려 줍니다(안전 확인용).
 *   ORIGIN_KEY              (secret) 프록시가 붙여 보내는 값. 저장소에 적지 않습니다.
 *   BYPASS_FORWARDED_HOSTS  (선택) "www.xconda.ai,xconda.ai" 처럼 쉼표로 구분
 *
 * 모든 응답에 `x-hub-redirect` 헤더로 판정 결과를 남깁니다 → `npm run redirect:check` 가 읽습니다.
 *   301 · observe; would=301 · bypass:key · bypass:forwarded-host · pass:assets · pass:method · off
 *   + 페일세이프: blocked:no-bypass · blocked:key-unverified
 *     (observe 에서는 "observe; would=blocked:..." 로 미리 보여 줍니다)
 *
 * 🛡️ 페일세이프 (2026-12-01 — fail-closed: 설정이 잘못돼도 사이트는 안 멈춘다)
 *   예전 동작은 fail-open 이었습니다. 우회 설정이 아예 없어도 MODE=on 이면
 *   프록시 요청까지 301 을 내서 /hub/ 무한 반복이 났고, observe 에서는 301 이
 *   안 나가서 이 위험이 안 보였습니다.
 *   이제는 301 을 내기 전에 아래를 먼저 봅니다.
 *     1) 우회 설정이 아예 없음 (ORIGIN_KEY 없음 + BYPASS_FORWARDED_HOSTS 없음)
 *        → blocked:no-bypass — 어떤 요청에도 301 을 안 냅니다 (그냥 통과).
 *     2) 우회는 설정됐는데 이 요청이 프록시를 거쳤고 표식이 없음
 *        (x-forwarded-host 가 있는데 x-hub-origin-key 가 안 맞음)
 *        → blocked:key-unverified — 이 요청에는 301 을 안 냅니다 (그냥 통과).
 *     3) 표식이 맞음 → bypass:key / bypass:forwarded-host — 그대로 통과.
 *   즉 301 은 "직접 온 방문자 요청"에만 나가고, 프록시 요청·미설정 상태에서는
 *   절대 안 나갑니다. 최악의 경우 리다이렉트가 안 될 뿐, 사이트는 그대로 돕니다.
 *
 *   ⚠️ 이 Worker 가 프록시 요청을 알아보는 표식은 위 2개뿐입니다.
 *   프록시가 x-hub-origin-key 도 x-forwarded-host 도 안 보내면 Worker 는
 *   그 요청을 방문자로 보고 301 을 냅니다 (상태 저장 없이 구분할 방법이 없음).
 *   그래서 켜기 전에는 Logs(tail)에서 프록시 요청에 bypass:key (또는
 *   bypass:forwarded-host) 가 찍히는지 반드시 확인해야 합니다.
 *   (나중에 강화하려면 KV 에 "검증됨" 표시를 저장하는 방법이 있음 — 지금은 안 씀.
 *    KV 를 쓰면 대시보드 붙여넣기 배포가 안 되고 Tae-yoon 님이 KV 를 따로 만들어야
 *    해서, 지금은 상태 저장 없는 설계로 갑니다.)
 *
 * 순서·점검·되돌리기: reports/en-hub-subdirectory-handoff-20261114.md › 5-2
 */

export const SOURCE_HOST = "hub.xconda.ai";
export const SOURCE_PREFIX = "/en";
/** 새 주소(끝 `/`). src/content/seo.js › LOCALE_BASE_URLS.en 과 같아야 합니다(테스트가 지킵니다). */
export const TARGET_BASE = "https://www.xconda.ai/hub/";
export const KEY_HEADER = "x-hub-origin-key";
export const STATE_HEADER = "x-hub-redirect";
/**
 * 301 을 브라우저가 기억하는 시간. 헤더가 없으면 브라우저는 301 을 **기한 없이** 기억해서,
 * 나중에 영어 주소를 되돌려도 그 방문자는 계속 새 주소로 갑니다. 1시간으로 묶어 둡니다.
 */
export const REDIRECT_CACHE_SECONDS = 3600;

const MODES = ["observe", "on", "off"];

/**
 * ORIGIN_KEY 방식의 남은 구멍을 KV 로 막습니다.
 *
 * 남은 구멍: 프록시가 x-hub-origin-key 도 x-forwarded-host 도 안 보내면,
 *            프록시 요청이 방문자와 똑같이 보여 301 이 나갑니다(무한 반복).
 * 해결: observe 단계에서 "키가 실제로 맞았다"를 KV 에 기록해 두고,
 *       on 에서 그 기록이 없으면(오타·미설정) 301 을 내지 않습니다.
 *
 * KV(QNA_STATE)가 없으면 이 검사는 건너뜁니다 — 설정 부담을 늘리지 않기 위해서입니다.
 * 대신 그 경우엔 BYPASS_FORWARDED_HOSTS(방법 B)가 무상태로 안전합니다.
 */
const STATE_KV_KEY = "redirect:key-verified";
const STATE_TTL = 60 * 60 * 24 * 90; // 90일

export async function keyVerifiedInKv(env) {
  const kv = env?.QNA_STATE;
  if (!kv || typeof kv.get !== "function") return true; // KV 없으면 건너뜀
  try {
    return Boolean(await kv.get(STATE_KV_KEY));
  } catch {
    return true; // KV 오류로 301 을 막지는 않음
  }
}

async function rememberKeyVerified(env) {
  const kv = env?.QNA_STATE;
  if (!kv || typeof kv.put !== "function") return;
  try {
    await kv.put(STATE_KV_KEY, String(Date.now()), { expirationTtl: STATE_TTL });
  } catch { /* 무시 */ }
}

/** `/en` · `/en/…` 뒤쪽 경로를 새 주소용으로 다듬어 돌려줍니다. 대상이 아니면 null. */
export function restOf(pathname) {
  if (pathname === SOURCE_PREFIX) return "";
  if (!pathname.startsWith(`${SOURCE_PREFIX}/`)) return null;
  // 앞쪽 `/` 를 걷어 내 `/hub//…` 같은 주소가 생기지 않게 합니다.
  let rest = pathname.slice(SOURCE_PREFIX.length + 1).replace(/^\/+/, "");
  // …/index.html → …/  (같은 글의 대표 주소로 모읍니다)
  rest = rest.replace(/(^|\/)index\.html$/, "$1");
  // 끝 슬래시 없는 글 주소는 여기서 붙여 한 번에 보냅니다(안 붙이면 새 주소에서 301 이 한 번 더 납니다).
  const last = rest.split("/").pop();
  if (rest && !rest.endsWith("/") && !/\.[a-z][a-z0-9]{1,5}$/i.test(last)) rest += "/";
  return rest;
}

function bypassReason(headers, env) {
  const key = String(env.ORIGIN_KEY ?? "");
  if (key && headers.get(KEY_HEADER) === key) return "key";
  const hosts = String(env.BYPASS_FORWARDED_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (hosts.length && hosts.includes(forwardedHost(headers))) return "forwarded-host";
  return "";
}

function forwardedHost(headers) {
  return (headers.get("x-forwarded-host") ?? "").split(",")[0].trim().toLowerCase();
}

/**
 * 요청 하나를 어떻게 처리할지 정합니다(네트워크 없음 — 테스트가 이 함수를 직접 부릅니다).
 * @returns {{ action: "redirect" | "pass", state: string, location?: string }}
 */
/**
 * 우회 수단이 하나라도 설정돼 있는가 — ORIGIN_KEY(시크릿) 또는 BYPASS_FORWARDED_HOSTS.
 * 둘 다 없으면 301 을 켜도 소용없고, 켜는 순간 무한 반복이 되므로 아예 301 을 내지 않는다.
 * (공백만 있는 값은 없는 것으로 본다.)
 */
function hasBypassConfig(env) {
  if (String(env.ORIGIN_KEY ?? "").trim() !== "") return true;
  return String(env.BYPASS_FORWARDED_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean).length > 0;
}

export function decide({ url, method = "GET", headers = new Headers() }, env = {}) {
  const mode = MODES.includes(env.MODE) ? env.MODE : "observe";
  if (url.hostname !== SOURCE_HOST) return { action: "pass", state: "pass:host" };
  const rest = restOf(url.pathname);
  if (rest === null) return { action: "pass", state: "pass:path" };
  // en/assets/ 의 이미지는 새 주소에 없습니다(프록시는 /hub/assets/ 를 넘기지 않음) — 그대로 둡니다.
  if (rest.startsWith("assets/")) return { action: "pass", state: "pass:assets" };
  if (method !== "GET" && method !== "HEAD") return { action: "pass", state: "pass:method" };
  const bypass = bypassReason(headers, env);
  if (bypass) return { action: "pass", state: `bypass:${bypass}` };
  if (mode === "off") return { action: "pass", state: "off" };

  // 주소는 고정된 새 주소 뒤에 **이어 붙입니다**(new URL 로 풀지 않음 → 다른 도메인으로 샐 수 없습니다).
  const location = `${TARGET_BASE}${rest}${url.search}`;
  // observe: 301 은 내지 않고, 어떤 x-forwarded-host 가 왔는지만 함께 알려 줍니다(프록시 구분값 찾기용).
  const seen = forwardedHost(headers).replace(/[^a-z0-9.:-]/g, "") || "-";

  // 🛡️ 페일세이프 — 301 을 내기 전에 우회 설정부터 확인한다.
  if (!hasBypassConfig(env)) {
    // 우회 설정이 아예 없음: 켜도 301 을 내지 않는다 (그냥 통과 — 사이트는 안 멈춘다).
    if (mode === "on") return { action: "pass", state: "blocked:no-bypass" };
    return { action: "pass", state: `observe; would=blocked:no-bypass; xfh=${seen}`, location };
  }
  if (forwardedHost(headers) !== "") {
    // 프록시를 거친 요청인데 우회 표식이 없음: 이 요청에 301 을 내면 무한 반복이 된다.
    // (표식은 x-hub-origin-key 또는 BYPASS_FORWARDED_HOSTS 둘뿐 — 위 bypassReason 에서 이미 봤다.)
    if (mode === "on") return { action: "pass", state: "blocked:key-unverified" };
    return { action: "pass", state: `observe; would=blocked:key-unverified; xfh=${seen}`, location };
  }
  // KV 에 "키가 맞았다" 기록이 없으면(오타·미설정) 301 을 내지 않는다.
  // __KEY_VERIFIED 는 fetch 가 KV 를 읽어 넣어 주는 값입니다(decide 는 동기 함수).
  if (mode === "on" && env.__KEY_VERIFIED === false) {
    return { action: "pass", state: "blocked:key-unverified" };
  }
  if (mode === "on") return { action: "redirect", state: "301", location };
  return { action: "pass", state: `observe; would=301; xfh=${seen}`, location };
}

export default {
  async fetch(request, env = {}) {
    // 프록시 키가 맞았으면 기록 → 나중에 on 으로 켤 때 "검증됨" 근거가 됩니다
    if (bypassReason(request.headers, env) === "key") await rememberKeyVerified(env);

    const keyOk = await keyVerifiedInKv(env);
    const verdict = decide(
      { url: new URL(request.url), method: request.method, headers: request.headers },
      { ...env, __KEY_VERIFIED: keyOk },
    );
    if (verdict.action === "redirect") {
      return new Response(null, {
        status: 301,
        headers: {
          location: verdict.location,
          "cache-control": `public, max-age=${REDIRECT_CACHE_SECONDS}`,
          [STATE_HEADER]: verdict.state,
        },
      });
    }
    const origin = await fetch(request);
    const response = new Response(origin.body, origin);
    response.headers.set(STATE_HEADER, verdict.state);
    return response;
  },
};

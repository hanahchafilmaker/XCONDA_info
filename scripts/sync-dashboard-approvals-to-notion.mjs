#!/usr/bin/env node
/**
 * 대시보드 승인 → 노션 `승인` 체크박스 (2026-12-04, Cha 지시)
 *
 *   node scripts/sync-dashboard-approvals-to-notion.mjs --dry-run   # 읽기만, 뭘 켤지 표시
 *   node scripts/sync-dashboard-approvals-to-notion.mjs --write     # 체크박스를 실제로 켬
 *
 * 왜 필요한가
 *   마케팅 대시보드(#content-h → MHW 탭)의 [승인] 버튼은 Worker KV에만
 *   승인 기록을 남기고, 허브 게시를 트리거하는 노션 `승인` 체크박스는
 *   건드리지 않았습니다. 그래서 대시보드에서 승인해도 허브에 안 올라가고,
 *   노션에 직접 들어가 체크박스를 켜야 했습니다. 이 스크립트가 그 사이를
 *   잇습니다: 대시보드 승인 기록을 읽어, 승인된 글의 노션 체크박스를 켭니다.
 *   `scripts/notion-en-sync.mjs` main() 시작 부분에서 부르므로, 같은 실행 안에서
 *   체크→반영까지 끝나고 대시보드 승인 후 최대 20분이면 허브 게시가 됩니다.
 *   단독 실행(`node scripts/sync-dashboard-approvals-to-notion.mjs --write`)도 가능합니다.
 *
 * 하는 일
 *   1. Worker 공개 기록(`GET /approvals`)에서 승인된 글을 읽습니다.
 *   2. 승인자(`wjwn93@gmail.com`, Cha 결정 2026-12-03)가 승인한 글만 대상으로 합니다.
 *   3. 각 글의 노션 페이지에서 `승인` 체크박스 현재 값을 읽습니다.
 *      이미 켜져 있으면 건드리지 않습니다(멱등성).
 *   4. 꺼져 있으면 `승인` 체크박스만 켭니다(PATCH). 본문·제목·다른 속성은
 *      요청에 담지 않으므로 건드리지 않습니다.
 *
 * 안전 원칙
 *   · 승인 기록이 없는 글은 **읽지도 쓰지도 않습니다**. 대시보드에서 승인하지
 *     않은 ②③번 글의 체크박스는 이 스크립트가 절대 켜지 않습니다.
 *   · 대상은 아래 `ARTICLE_PAGE_IDS` 3건으로 고정합니다. 모르는 글 ID가
 *     승인 기록에 있어도 무시합니다(새 글은 여기에 추가해야 합니다).
 *   · 기본은 dry-run. `--write` 를 줘야 노션에 씁니다.
 *   · 한 글의 PATCH 가 실패해도 나머지는 계속하고, 실패를 로그·요약에 남깁니다.
 *     종료 코드는 실패가 있으면 1입니다(워크플로는 continue-on-error 로
 *     뒤의 동기화를 계속합니다 — 이미 체크된 글의 반영을 막지 않습니다).
 *
 * 환경 변수
 *   NOTION_TOKEN          노션 통합 토큰(워크플로에서는 secrets.NOTION_TOKEN)
 *   NOTION_EN_APPROVE_PROP 승인 체크박스 이름 (기본 `승인`)
 *   APPROVALS_URL         대시보드 승인 기록 주소
 *                         (기본 https://geo-run-request.wjwn93.workers.dev/approvals)
 */
import { fileURLToPath } from "node:url";
import path from "node:path";

const NOTION = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";

/** 승인할 수 있는 유일한 메일 (Cha 결정, 2026-12-03). */
export const APPROVER_EMAIL = "wjwn93@gmail.com";

export const APPROVALS_URL_DEFAULT = "https://geo-run-request.wjwn93.workers.dev/approvals";

/**
 * 대시보드 글 ID → 노션 영어 글 DB 페이지 ID.
 * `xconda-planning/marketing/mhw-articles.json` 의 notionUrl(하이픈 없는 32자리 16진수)을
 * 표준 UUID 형식(8-4-4-4-12)으로 적은 값입니다.
 * 새 MHW 글이 추가되면 여기에 한 줄을 추가해야 합니다.
 *
 * ⚠️ 2026-12-19 수정: 이 표의 세 값은 하이픈이 잘못 찍혀(마지막 12자리를 `ec92-7aec37be`
 *    처럼 4+8로 나눠) 유효한 UUID 가 아니었습니다. 그래서 노션 API 가 매 실행마다
 *    `path.page_id should be a valid uuid`(HTTP 400)로 거절해, 대시보드 승인 → 노션 `승인`
 *    체크가 2026-12-04 도입 이후 한 번도 켜지지 못했습니다. 값은 mhw-articles.json 의
 *    notionUrl 과 대조해 바로잡았고, 아래 `canonicalPageId` 가 다시 어긋나지 않게 막습니다.
 */
export const ARTICLE_PAGE_IDS = {
  "mhw-article-1": "4252ebc0-17ad-819d-9997-ec927aec37be",
  "mhw-article-2": "4252ebc0-17ad-8114-a09b-fb943b5f2681",
  "mhw-article-3": "4252ebc0-17ad-8135-a5af-dae9a9930352",
};

/** 노션 페이지 ID 의 표준 형식(8-4-4-4-12 16진수). */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 노션 페이지 ID 를 표준 UUID(8-4-4-4-12)로 정리합니다.
 * 하이픈 없는 32자리나 하이픈이 잘못 찍힌 32자리 16진수도 하이픈을 모두 떼고 올바른 자리에
 * 다시 붙입니다. 32자리 16진수가 아니면 null.
 */
export function canonicalPageId(id) {
  const raw = String(id ?? "").trim().replace(/-/g, "");
  if (!/^[0-9a-f]{32}$/i.test(raw)) return null;
  const uuid = `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20)}`;
  return UUID_RE.test(uuid) ? uuid : null;
}

function env(name, fallback = "") {
  // GitHub Actions는 Variable이 없으면 빈 문자열을 넘깁니다.
  // `??`는 빈 문자열에 기본값을 주지 않으므로(2026-12-04 확인된 버그),
  // 빈 값이면 기본값을 씁니다.
  const value = String(process.env[name] ?? "").trim();
  return value || String(fallback ?? "").trim();
}

function headers(token) {
  return {
    Authorization: `Bearer ${token}`,
    "Notion-Version": NOTION_VERSION,
    "Content-Type": "application/json",
  };
}

async function notion(pathname, { token, fetcher, init = {} } = {}) {
  // 노션은 요청이 몰리면 429를 줍니다. 한 글 때문에 전체가 멈추지 않게 다시 시도합니다.
  for (let attempt = 0; ; attempt += 1) {
    const res = await fetcher(`${NOTION}${pathname}`, { headers: headers(token), ...init });
    if (res.ok) return res.json();
    const retryable = res.status === 429 || res.status >= 500;
    if (retryable && attempt < 4) {
      const header = Number(res.headers.get("retry-after"));
      const wait =
        Number.isFinite(header) && header > 0
          ? Math.min(header * 1000, 10000)
          : Math.min(500 * 2 ** attempt, 8000);
      await new Promise((resolve) => setTimeout(resolve, wait));
      continue;
    }
    const body = await res.text().catch(() => "");
    throw new Error(`Notion ${pathname} HTTP ${res.status} ${body.slice(0, 200)}`);
  }
}

/** Worker 승인 기록을 읽습니다. `{approvals: {...}}` 또는 그냥 map 둘 다 받습니다. */
export async function fetchApprovals(url, fetcher = fetch) {
  const res = await fetcher(url);
  if (!res.ok) throw new Error(`승인 기록 가져오기 실패: HTTP ${res.status} (${url})`);
  const raw = await res.json();
  if (raw && typeof raw === "object" && raw.approvals && typeof raw.approvals === "object") {
    return raw.approvals;
  }
  if (raw && typeof raw === "object") return raw;
  return {};
}

/**
 * 승인 기록 → 대상 글 목록. 승인자가 아니거나 모르는 글 ID면 제외합니다.
 * @returns {Array<{articleId: string, pageId: string, approvedBy: string, approvedAt: string}>}
 */
export function approvedTargets(approvals) {
  const out = [];
  for (const [articleId, rec] of Object.entries(approvals ?? {})) {
    // 표의 값이 유효한 UUID 가 아니면 보내지 않고 건너뜁니다(노션 400으로 전체가 멈추지 않게).
    const pageId = canonicalPageId(ARTICLE_PAGE_IDS[articleId]);
    if (!pageId) continue;
    if (rec?.approved_by !== APPROVER_EMAIL) continue;
    out.push({
      articleId,
      pageId,
      approvedBy: rec.approved_by,
      approvedAt: rec.approved_at ?? "",
    });
  }
  return out;
}

/**
 * 현재 체크박스 값과 비교해 뭘 할지 정합니다(순수 함수 — 네트워크 없음).
 * @returns {Array<{articleId: string, pageId: string, action: "tick" | "already"}>}
 */
export function decideTicks(targets, currentStates) {
  return (targets ?? []).map((t) => ({
    articleId: t.articleId,
    pageId: t.pageId,
    action: currentStates?.[t.articleId] === true ? "already" : "tick",
  }));
}

async function getCheckbox(pageId, approveProp, { token, fetcher }) {
  const page = await notion(`/pages/${encodeURIComponent(pageId)}`, { token, fetcher });
  const value = page?.properties?.[approveProp]?.checkbox;
  return value === true;
}

async function setCheckbox(pageId, approveProp, { token, fetcher }) {
  await notion(`/pages/${encodeURIComponent(pageId)}`, {
    token,
    fetcher,
    init: {
      method: "PATCH",
      body: JSON.stringify({ properties: { [approveProp]: { checkbox: true } } }),
    },
  });
}

/**
 * 대시보드 승인 → 노션 체크박스 동기화 한 번 실행.
 * @returns {{ticked: Array, already: Array, failed: Array<{articleId: string, pageId: string, error: string}>}}
 */
export async function syncApprovalsToNotion({
  token,
  approveProp = "승인",
  approvalsUrl = APPROVALS_URL_DEFAULT,
  dryRun = true,
  fetcher = fetch,
  log = console.log,
} = {}) {
  if (!token) throw new Error("NOTION_TOKEN이 없습니다");
  const approvals = await fetchApprovals(approvalsUrl, fetcher);
  const targets = approvedTargets(approvals);
  log(`대시보드 승인 ${targets.length}건: ${targets.map((t) => t.articleId).join(", ") || "(없음)"}`);
  const states = {};
  for (const t of targets) {
    states[t.articleId] = await getCheckbox(t.pageId, approveProp, { token, fetcher });
  }
  const decisions = decideTicks(targets, states);
  const result = { ticked: [], already: [], failed: [] };
  for (const d of decisions) {
    if (d.action === "already") {
      result.already.push(d);
      log(`- ${d.articleId}: 이미 체크됨 — 건드리지 않음`);
      continue;
    }
    if (dryRun) {
      result.ticked.push({ ...d, dryRun: true });
      log(`- ${d.articleId}: 체크할 예정 (dry-run — 쓰지 않음)`);
      continue;
    }
    try {
      await setCheckbox(d.pageId, approveProp, { token, fetcher });
      result.ticked.push(d);
      log(`- ${d.articleId}: 노션 \`${approveProp}\` 체크 완료`);
    } catch (error) {
      result.failed.push({ ...d, error: error.message });
      log(`- ${d.articleId}: 체크 실패 — ${error.message}`);
    }
  }
  log(
    `결과: 체크 ${result.ticked.length}건 · 이미 체크됨 ${result.already.length}건 · 실패 ${result.failed.length}건`,
  );
  return result;
}

function parseArgs(argv) {
  const opts = { dryRun: true };
  for (const arg of argv) {
    if (arg === "--write") opts.dryRun = false;
    else if (arg === "--dry-run") opts.dryRun = true;
  }
  return opts;
}

async function main(argv) {
  const { dryRun } = parseArgs(argv);
  const token = env("NOTION_TOKEN", "");
  const approveProp = env("NOTION_EN_APPROVE_PROP", "승인");
  const approvalsUrl = env("APPROVALS_URL", APPROVALS_URL_DEFAULT);
  const result = await syncApprovalsToNotion({ token, approveProp, approvalsUrl, dryRun });
  if (result.failed.length) {
    console.error(`✖ ${result.failed.length}건의 체크박스를 켜지 못했습니다 — 다음 실행에서 다시 시도합니다`);
    process.exitCode = 1;
  }
  if (dryRun) console.log("\n(dry-run — 노션에 쓰지 않았습니다. 실제로 켜려면 --write)");
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`✖ ${error.message}`);
    process.exit(1);
  });
}

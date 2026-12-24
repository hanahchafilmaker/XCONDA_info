/** 허브 홈 결함 수정(2026-12-24 인수인계 D6 · D8) 회귀 테스트 — 순수 함수만 봅니다. */
import test from "node:test";
import assert from "node:assert/strict";
import { bannerCopy } from "../src/content/bannerCopy.js";
import { alternateBase, localizedUrl } from "../src/content/seo.js";

test("배너 문구: 괄호 속 조건은 버리지 않고 부제로 옮긴다", () => {
  assert.deepEqual(
    bannerCopy({ title: "웰컴 크레딧 500 지급 재개 안내 (신규 회원 · Verify 인증 후 자동 지급)", summary: "x" }),
    { title: "웰컴 크레딧 500 지급 재개 안내", subtitle: "신규 회원 · Verify 인증 후 자동 지급" },
  );
  assert.deepEqual(
    bannerCopy({ title: "KOCCA AI 웹드라마 4편 국내 쇼케이스 (11/27 서울영화센터) 참가 신청 안내" }),
    { title: "KOCCA AI 웹드라마 4편 국내 쇼케이스 참가 신청 안내", subtitle: "11/27 서울영화센터" },
  );
});

test("배너 문구: 긴 제목은 쉼표·콜론 앞까지, 요약은 문장 단위로만 줄인다", () => {
  const copy = bannerCopy({
    title: "Seedance 2.6 4K + PixVerse V7, 엑스콘다에서 바로 만나보세요",
    summary: "Seedance 2.6 4K 지원 완료. PixVerse V7 신규 추가. 오늘부터 Xconda에서 바로 사용 가능",
  });
  assert.equal(copy.title, "Seedance 2.6 4K + PixVerse V7");
  assert.equal(copy.subtitle, "Seedance 2.6 4K 지원 완료. PixVerse V7 신규 추가.");
  assert.equal(bannerCopy({ title: "점검 안내, 12/25" }).title, "점검 안내, 12/25", "짧은 제목은 그대로");
  assert.deepEqual(bannerCopy({ title: "a", bannerTitle: "직접", bannerSubtitle: "입력" }), { title: "직접", subtitle: "입력" });
  assert.deepEqual(bannerCopy(), { title: "", subtitle: "" });
});

test("hreflang 기준: 프록시(/hub/)에서도 /hub/ja/ 같은 없는 주소를 만들지 않는다", () => {
  const www = "https://www.xconda.ai";
  for (const [url, loc, path] of [
    [`${www}/hub/`, { origin: www, pathname: "/hub/" }, ""],
    [`${www}/hub/qna/x/`, { origin: www, pathname: "/hub/qna/x/" }, "qna/x/"],
    ["https://hub.xconda.ai/en/", { origin: "https://hub.xconda.ai", pathname: "/en/" }, ""],
    ["https://hub.xconda.ai/qna/x/", { origin: "https://hub.xconda.ai", pathname: "/qna/x/" }, "qna/x/"],
  ]) {
    const alt = alternateBase(url, loc);
    assert.deepEqual(alt, { site: "https://hub.xconda.ai/", path }, url);
    assert.equal(localizedUrl(alt.site, "ko", alt.path), `https://hub.xconda.ai/${path}`);
    assert.equal(localizedUrl(alt.site, "ja", alt.path), `https://hub.xconda.ai/ja/${path}`);
    assert.equal(localizedUrl(alt.site, "en", alt.path), `${www}/hub/${path}`);
  }
  assert.equal(alternateBase("https://other.example/", { origin: www, pathname: "/hub/" }), null);
});

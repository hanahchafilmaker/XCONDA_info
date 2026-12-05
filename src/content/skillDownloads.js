/**
 * Claude 스킬 파일의 **공식 다운로드 링크** — 챗봇 답변용 카탈로그
 * ---------------------------------------------------------------------------
 * 왜 이 파일이 있나 (2026-12-05)
 *   "스킬은 어디서 받을 수 있나요?" 라는 질문에 챗봇이
 *   "참고 문서에는 다운로드 링크 URL 이 없어서 드릴 수 없다" 고 답했습니다.
 *   원인은 세 가지였습니다.
 *     ① Q&A 요약(`where-to-get-skills`)에 URL 이 없다.
 *     ② 실제 파일 링크가 들어 있는 글은 **블로그(post)** 인데, 챗봇 색인은
 *        faq · notice · guide · tool 만 담습니다 (ChatBot.tsx 의 buildChatIndex 호출).
 *     ③ 그래서 검색으로 어떤 문서를 골라도 답변에 URL 이 실릴 수 없다.
 *   그래서 링크를 **한 곳**(이 파일)에 모으고, 다운로드를 묻는 Q&A 문서의
 *   답변에만 덧붙입니다(`withSkillDownloadLinks`).
 *
 *   같은 날 노션 `XCONDA 허브 Q&A` 답변에도 이 링크를 넣었습니다. 그 뒤로는
 *   원문에 링크가 있으므로 덧붙이지 않고(`hasSkillDownloadUrl`), 번역본처럼
 *   아직 링크가 없는 답변에만 아래 문장이 보충됩니다.
 *
 * 링크의 출처 (임의로 만들지 마세요)
 *   전부 허브 글 `post/xconda-skill-set`(Xconda 스킬 3종 세트 무료 제공)과
 *   `post/ai-video-9-cut-curse-fix` 가 실제로 걸고 있는 구글 드라이브 파일입니다.
 *   파일을 갱신하면 이 표와 두 글을 **함께** 고치고 `npm run test:unit` 을 돌리세요.
 *   (scripts/chatSearch.test.mjs 가 아래 링크가 답변에 실리는지 검사합니다.)
 */

/** ① FLEXBOARD 스킬 — 시나리오를 컷으로 나누고 글콘티·FLEXBOARD 프롬프트를 만듭니다. */
export const FLEXBOARD_SKILL_DOWNLOAD = {
  id: "flexboard-skill",
  file: "flexboard-script-prompt-v1.3.0.zip",
  url: "https://drive.google.com/uc?export=download&id=1CD4BmMVTtOK9nhBOJkD1CttBO4MGcix1",
};

/** ② XCONDA 프롬프트 편집기 지침 v5.4 — 스킬이 아니라 Claude 프로젝트 지침에 넣는 파일입니다. */
export const XCONDA_PROMPT_GUIDE_DOWNLOAD = {
  id: "xconda-prompt-guide",
  file: "Xconda_prompt_guide_html_v5.4.txt",
  url: "https://drive.google.com/uc?export=download&id=1w5Mr8cE45xL0hoeUx-PKuSZN4t1sbNzR",
};

/** ③ 세트 전체(스킬·지침·매뉴얼)를 한 번에 보는 드라이브 폴더 */
export const SKILL_SET_FOLDER_DOWNLOAD = {
  id: "skill-set-folder",
  file: "Xconda 스킬 3종 세트 (드라이브 폴더)",
  url: "https://drive.google.com/drive/folders/1Q134OnfFaTzv4ngOGPyl9khE_xVFW05r?usp=sharing",
};

export const SKILL_DOWNLOADS = [
  FLEXBOARD_SKILL_DOWNLOAD,
  XCONDA_PROMPT_GUIDE_DOWNLOAD,
  SKILL_SET_FOLDER_DOWNLOAD,
];

/** 설치 순서·설명이 정리된 허브 글 (링크가 바뀌어도 이 글에서 다시 찾을 수 있습니다) */
export const SKILL_DOWNLOAD_GUIDE_URL = "https://hub.xconda.ai/post/xconda-skill-set/";

/**
 * 답변에 다운로드 링크를 덧붙일 Q&A 슬러그.
 * 파일을 어디서 받는지 묻는 질문만 대상으로 합니다 (설치 방법 글은 설치 절차에 집중).
 */
export const SKILL_DOWNLOAD_SLUGS = ["where-to-get-skills"];

/**
 * 챗봇·AI 참고 문서에 넣을 다운로드 안내 문장.
 *
 * ko 는 한국어, 그 밖의 언어(en·ja·zh)는 영어 문장을 씁니다. 파일 이름과 URL 은
 * 언어와 무관하게 그대로이므로, 일본어·중국어 화면에서도 받는 데는 문제가 없습니다.
 * (문장을 언어별로 늘리려면 이 함수만 고치면 됩니다.)
 */
export function skillDownloadText(lang = "ko") {
  const ko = String(lang).toLowerCase().startsWith("ko");
  const lines = ko
    ? [
        "스킬 파일 다운로드 링크입니다. 아래 주소에서 바로 내려받을 수 있고, 스킬은 압축을 풀지 말고 zip 파일 그대로 Claude에 올립니다.",
        `· FLEXBOARD 스킬 (${FLEXBOARD_SKILL_DOWNLOAD.file}): ${FLEXBOARD_SKILL_DOWNLOAD.url}`,
        `· XCONDA 프롬프트 편집기 지침 v5.4 (${XCONDA_PROMPT_GUIDE_DOWNLOAD.file}): 이 파일은 스킬이 아니라 Claude 프로젝트 지침에 넣습니다. ${XCONDA_PROMPT_GUIDE_DOWNLOAD.url}`,
        `· 세트 전체 보기 (구글 드라이브 폴더): ${SKILL_SET_FOLDER_DOWNLOAD.url}`,
        `설치 순서와 안내서는 이 글에 정리되어 있습니다: ${SKILL_DOWNLOAD_GUIDE_URL}`,
      ]
    : [
        "Here are the download links for the skill files. Upload the skill zip as it is — do not unzip it.",
        `· FLEXBOARD skill (${FLEXBOARD_SKILL_DOWNLOAD.file}): ${FLEXBOARD_SKILL_DOWNLOAD.url}`,
        `· XCONDA prompt editor guide v5.4 (${XCONDA_PROMPT_GUIDE_DOWNLOAD.file}): this one goes into Claude project instructions, not Skills. ${XCONDA_PROMPT_GUIDE_DOWNLOAD.url}`,
        `· Full set (Google Drive folder): ${SKILL_SET_FOLDER_DOWNLOAD.url}`,
        `Install steps and the handbook are collected in this post: ${SKILL_DOWNLOAD_GUIDE_URL}`,
      ];
  return lines.join("\n");
}

/**
 * 답변 안에 이미 공식 다운로드 링크가 실려 있는지.
 *
 * 2026-12-05: 노션 `XCONDA 허브 Q&A` 의 답변에도 같은 링크를 넣었습니다. 그 뒤로는
 * 원문 요약에 링크가 이미 있으므로 **덧붙이지 않습니다**(같은 링크가 두 번 나오면 지저분합니다).
 * 번역본(en·ja·zh)처럼 링크가 아직 없는 답변에만 아래 문장이 보충됩니다.
 */
export function hasSkillDownloadUrl(text) {
  const value = String(text ?? "");
  if (SKILL_DOWNLOADS.some((link) => value.includes(link.url))) return true;
  return /drive\.google\.com/i.test(value);
}

/**
 * 다운로드를 묻는 Q&A 문서의 요약 뒤에 공식 링크를 덧붙입니다.
 * 대상이 아니거나 링크가 이미 실려 있으면 원문을 그대로 돌려줍니다.
 */
export function withSkillDownloadLinks(slug, summary, lang = "ko") {
  if (!slug || !SKILL_DOWNLOAD_SLUGS.includes(slug)) return summary;
  const base = String(summary ?? "").trim();
  if (hasSkillDownloadUrl(base)) return summary;
  return base ? `${base}\n\n${skillDownloadText(lang)}` : skillDownloadText(lang);
}

/** 이 문서에 다운로드 링크를 덧붙이는지 (색인 문장을 늘릴지 판단할 때 씁니다) */
export function hasSkillDownloadLinks(slug) {
  return Boolean(slug) && SKILL_DOWNLOAD_SLUGS.includes(String(slug));
}

export type SkillDownloadLink = {
  /** 표에서 구분하는 짧은 id */
  id: string;
  /** 파일 이름 — 사용자가 받은 파일과 대조할 수 있게 그대로 적습니다 */
  file: string;
  /** 내려받기 주소 (구글 드라이브) */
  url: string;
};

export declare const FLEXBOARD_SKILL_DOWNLOAD: SkillDownloadLink;
export declare const XCONDA_PROMPT_GUIDE_DOWNLOAD: SkillDownloadLink;
export declare const SKILL_SET_FOLDER_DOWNLOAD: SkillDownloadLink;
export declare const SKILL_DOWNLOADS: SkillDownloadLink[];

export declare const SKILL_DOWNLOAD_GUIDE_URL: string;
export declare const SKILL_DOWNLOAD_SLUGS: string[];

export declare function skillDownloadText(lang?: string): string;
export declare function hasSkillDownloadUrl(text: string): boolean;
export declare function withSkillDownloadLinks(
  slug: string | undefined,
  summary: string,
  lang?: string,
): string;
export declare function hasSkillDownloadLinks(slug: string | undefined): boolean;

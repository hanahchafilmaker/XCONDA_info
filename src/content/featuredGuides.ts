/**
 * 홈 「툴사용법」 카드 12장 — 허브 개편 시안(2026-12-23)의 구성·순서·표지 색·해시태그.
 *
 * 카드는 실제 글을 가리킵니다. 날짜는 여기 적지 않고 노션 글에서 읽습니다.
 *  - slug 의 글이 있으면 그 글을 엽니다.
 *  - 글이 없으면(미발행·샘플 모드) tool 이 있는 카드만 해당 툴의 현재 가이드를 열고,
 *    tool 도 없으면 카드를 그리지 않습니다 — 열리지 않는 카드를 남기지 않기 위해서입니다.
 *
 * 영어 제목에는 이모지를 쓰지 않습니다(MHW 2026-12-24 A-9). 한국어는 시안 그대로입니다.
 */
export type GuideCover = "amber" | "dark" | "purple" | "blue" | "green" | "coral" | "teal" | "slate";
type Text = { ko: string; en: string };

export type FeaturedGuide = {
  slug: string;
  /** 글이 없을 때 대신 여는 툴 가이드 (src/content/tools.ts 의 slug) */
  tool?: string;
  cover: GuideCover;
  title: Text;
  label: Text;
  tags: { ko: [string, string]; en: [string, string] };
};

export const FEATURED_GUIDES: readonly FeaturedGuide[] = [
  {
    slug: "flexboard-storyboard-guide",
    tool: "flexboard",
    cover: "amber",
    title: { ko: "대본에서 영상까지 한 번에 잇는 플렉스보드 7단계 사용법 🎬", en: "Flex Board in 7 steps: from script to finished video" },
    label: { ko: "플렉스보드", en: "Flex Board" },
    tags: { ko: ["플렉스보드", "7단계입문"], en: ["FlexBoard", "7Steps"] },
  },
  {
    slug: "blocking-board-beta-free-open",
    tool: "blocking-board",
    cover: "dark",
    title: { ko: "프롬프트로 3D 동선·카메라 잡는 블로킹보드 시작하기 🎥", en: "Getting started with Blocking Board (3D)" },
    label: { ko: "블로킹보드", en: "Blocking Board" },
    tags: { ko: ["블로킹보드", "3D구도"], en: ["BlockingBoard", "3DFraming"] },
  },
  {
    slug: "xconda-image-generator-input-guide",
    tool: "image",
    cover: "purple",
    title: { ko: "모델별 옵션·레퍼런스 업로드 규격 한눈에 정리 🖼️", en: "Image models at a glance: options and reference upload specs" },
    label: { ko: "입력 가이드", en: "Input guide" },
    tags: { ko: ["이미지생성기", "파일규격"], en: ["ImageGenerator", "FileSpecs"] },
  },
  {
    slug: "xconda-video-generator-input-guide",
    tool: "video",
    cover: "blue",
    title: { ko: "T2V·I2V 모드 선택 기준과 모델별 영상 규격 총정리 ⚡", en: "T2V or I2V? How to choose, plus video specs by model" },
    label: { ko: "입력 가이드", en: "Input guide" },
    tags: { ko: ["영상생성기", "T2V·I2V"], en: ["VideoGenerator", "T2V·I2V"] },
  },
  {
    slug: "seedance-25-draft-14-days",
    cover: "green",
    title: { ko: "480p로 먼저 확인하고 1080p로 뽑는 Draft 활용 팁 💡", en: "Draft mode tip: check in 480p, then finish in 1080p" },
    label: { ko: "절약 팁", en: "Saving tip" },
    tags: { ko: ["Draft모드", "크레딧절약"], en: ["DraftMode", "SaveCredits"] },
  },
  {
    slug: "video-upscaler",
    tool: "upscale",
    cover: "coral",
    title: { ko: "최종 컷 선명도를 4K로 끌어올리는 업스케일러 사용법 ✨", en: "How to sharpen your final cut to 4K with the Upscaler" },
    label: { ko: "후보정", en: "Finishing" },
    tags: { ko: ["업스케일러", "4K고화질"], en: ["Upscaler", "4K"] },
  },
  {
    slug: "xconda-skill-set",
    cover: "teal",
    title: { ko: "작업 속도를 확 줄여 주는 무료 Xconda 스킬셋 설치하기 🛠️", en: "Install the free Xconda skill set and work faster" },
    label: { ko: "무료 배포", en: "Free download" },
    tags: { ko: ["스킬셋3종", "프롬프트"], en: ["SkillSet", "Prompts"] },
  },
  {
    slug: "xconda-workspace-beta-open",
    cover: "slate",
    title: { ko: "프로젝트별 대본·에셋·컷을 한곳에 모으는 팀 협업 가이드 🤝", en: "Team guide: keep scripts, assets and cuts together by project" },
    label: { ko: "협업 기능", en: "Collaboration" },
    tags: { ko: ["Workspace", "팀협업"], en: ["Workspace", "Teamwork"] },
  },
  {
    slug: "ai-video-beginner-guide",
    cover: "green",
    title: { ko: "처음 써 보는 분을 위한 Xconda AI 영상 첫걸음 🚀", en: "New to Xconda? Your first steps in AI video" },
    label: { ko: "입문", en: "Beginner" },
    tags: { ko: ["입문가이드", "첫영상"], en: ["Beginner", "FirstVideo"] },
  },
  {
    slug: "scenario-to-final-video",
    cover: "coral",
    title: { ko: "대본 한 편을 Seedance 프롬프트로 바꾸는 실전 순서 📝", en: "Turning a script into Seedance prompts, step by step" },
    label: { ko: "프롬프트", en: "Prompts" },
    tags: { ko: ["시나리오", "프롬프트"], en: ["Screenplay", "Prompts"] },
  },
  {
    slug: "ai-video-9-cut-curse-fix",
    cover: "dark",
    title: { ko: "중간부터 인물·톤이 안 튀게 잡는 컷 일관성 5단계 🎯", en: "5 steps to keep characters and tone consistent across cuts" },
    label: { ko: "일관성 팁", en: "Consistency tip" },
    tags: { ko: ["컷일관성", "체크리스트"], en: ["CutConsistency", "Checklist"] },
  },
  {
    slug: "ai-video-background-consistency",
    cover: "purple",
    title: { ko: "컷마다 배경이 달라지는 이유와 레퍼런스 고정 방법 🏙️", en: "Why backgrounds drift between cuts, and how to lock them" },
    label: { ko: "일관성 팁", en: "Consistency tip" },
    tags: { ko: ["배경고정", "레퍼런스"], en: ["LockBackground", "References"] },
  },
];

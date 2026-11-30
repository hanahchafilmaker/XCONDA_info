import type { Target } from "../i18n/google";

export declare const BEGINNER_STEP_COUNT: number;

export interface BeginnerGuideStep {
  number: number;
  id: string;
  shortTitle: string;
  title: string;
  intro: string;
  actions: string[];
  tip: string;
  toolSlug?: string;
  toolName?: string;
  secondaryToolSlug?: string;
  secondaryToolName?: string;
  guideDocSlug?: string;
  guideDocName?: string;
  secondaryGuideDocSlug?: string;
  secondaryGuideDocName?: string;
  studioPath: string;
  studioLabel: string;
}

export interface BeginnerGuideUi {
  chip: string;
  headerBtn: string;
  badge: string;
  stepLabel: (n: number, total: number) => string;
  tipLabel: string;
  prev: string;
  next: (shortTitle: string) => string;
  restart: string;
  openToolGuide: (name: string) => string;
  openDocGuide: (name: string) => string;
  tryStudio: (name: string) => string;
  stepNavAria: string;
  userPrompt: (stepNum: number, shortTitle: string) => string;
  followUpTitle: string;
  followUps: string[];
}

export interface BeginnerGuideBundle {
  ui: BeginnerGuideUi;
  steps: BeginnerGuideStep[];
}

export declare function beginnerGuideLocale(target?: string | null): Target;
export declare function getBeginnerGuide(target?: string | null): BeginnerGuideBundle;
export declare function matchBeginnerGuideIntent(query: string): { matched: boolean; stepIndex: number };

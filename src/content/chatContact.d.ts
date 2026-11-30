export declare const SUPPORT_EMAIL_KR: string;
export declare const SUPPORT_EMAIL_GLOBAL: string;
export declare const SUPPORT_PHONE_KR: string;

export declare function isKoreanTarget(target?: string | null): boolean;
export declare function localizeChatContact(text: string, target: string, slug?: string): string;
export declare function hasKoreanSupportContact(text: string): boolean;

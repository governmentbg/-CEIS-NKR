export const SystemPageType = {
    AccessibilityPolicy: "accessibility_policy",
    PrivacyPolicy: "privacy_policy",
    Feedback: "feedback",
    About: "about",
} as const;

export type SystemPageType =
    (typeof SystemPageType)[keyof typeof SystemPageType];

export const systemPageTypes = [
    SystemPageType.AccessibilityPolicy,
    SystemPageType.PrivacyPolicy,
    SystemPageType.Feedback,
    SystemPageType.About,
] as const satisfies readonly SystemPageType[];

export function isValidSystemPageType(value: string): value is SystemPageType {
    return Object.values(SystemPageType).includes(value as SystemPageType);
}

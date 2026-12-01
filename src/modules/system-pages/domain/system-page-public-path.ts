import { SystemPageType } from "./system-page-type";

export const systemPagePublicPathByType: Record<SystemPageType, string> = {
    [SystemPageType.AccessibilityPolicy]: "/accessibility",
    [SystemPageType.PrivacyPolicy]: "/privacy",
    [SystemPageType.Feedback]: "/feedback",
    [SystemPageType.About]: "/about",
};

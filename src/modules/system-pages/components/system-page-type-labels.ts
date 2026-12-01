import { type Keyword, str } from "@/building-blocks/application/localization";
import { SystemPageType } from "../domain/system-page-type";

export const systemPageTypeKeywords: Record<SystemPageType, Keyword> = {
    [SystemPageType.AccessibilityPolicy]:
        str.systemPages.types.accessibilityPolicy,
    [SystemPageType.PrivacyPolicy]: str.systemPages.types.privacyPolicy,
    [SystemPageType.Feedback]: str.systemPages.types.feedback,
    [SystemPageType.About]: str.systemPages.types.about,
};

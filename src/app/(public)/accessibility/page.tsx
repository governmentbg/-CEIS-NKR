import { buildPageMetadata } from "@/building-blocks/application/localization";
import {
    SystemPageType,
    SystemPageView,
    systemPageTypeKeywords,
} from "@/modules/system-pages";

export function generateMetadata() {
    return buildPageMetadata(
        systemPageTypeKeywords[SystemPageType.AccessibilityPolicy],
    );
}

export default function AccessibilityPage() {
    return <SystemPageView type={SystemPageType.AccessibilityPolicy} />;
}

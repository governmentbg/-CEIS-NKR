import { buildPageMetadata } from "@/building-blocks/application/localization";
import {
    SystemPageType,
    SystemPageView,
    systemPageTypeKeywords,
} from "@/modules/system-pages";

export function generateMetadata() {
    return buildPageMetadata(
        systemPageTypeKeywords[SystemPageType.PrivacyPolicy],
    );
}

export default function PrivacyPage() {
    return <SystemPageView type={SystemPageType.PrivacyPolicy} />;
}

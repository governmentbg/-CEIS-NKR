import { buildPageMetadata } from "@/building-blocks/application/localization";
import {
    SystemPageType,
    SystemPageView,
    systemPageTypeKeywords,
} from "@/modules/system-pages";

export function generateMetadata() {
    return buildPageMetadata(systemPageTypeKeywords[SystemPageType.About]);
}

export default function AboutPage() {
    return <SystemPageView type={SystemPageType.About} />;
}

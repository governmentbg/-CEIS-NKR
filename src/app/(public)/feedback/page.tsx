import { buildPageMetadata } from "@/building-blocks/application/localization";
import {
    SystemPageType,
    SystemPageView,
    systemPageTypeKeywords,
} from "@/modules/system-pages";

export function generateMetadata() {
    return buildPageMetadata(systemPageTypeKeywords[SystemPageType.Feedback]);
}

export default function FeedbackPage() {
    return <SystemPageView type={SystemPageType.Feedback} />;
}

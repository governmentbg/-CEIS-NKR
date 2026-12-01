import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { PublicInformationList } from "@/modules/content-library";

export function generateMetadata() {
    return buildPageMetadata(str.core.nav.information);
}

export default async function InformationPage() {
    return <PublicInformationList />;
}

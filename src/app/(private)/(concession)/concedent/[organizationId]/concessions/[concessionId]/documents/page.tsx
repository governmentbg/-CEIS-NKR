import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { ConcessionDocumentsPage } from "@/modules/concessions";

export function generateMetadata() {
    return buildPageMetadata(str.concessions.detail.steps.documentsTitle);
}

export default async function ConcessionDocumentsRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; concessionId: string }>;
}>) {
    const { organizationId, concessionId } = await params;

    return (
        <ConcessionDocumentsPage
            concessionId={concessionId}
            organizationId={organizationId}
        />
    );
}

import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    PreliminaryControlDocumentEditor,
    ProcedureBatchPreliminaryControlDocumentType,
    preliminaryControlAuthorizationService,
} from "@/modules/preliminary-control";

export function generateMetadata() {
    return buildPageMetadata(
        str.preliminaryControl.documentTypes.recommendationsReport,
    );
}

export default async function AdminPreliminaryControlRecommendationsReportPage({
    params,
}: Readonly<{
    params: Promise<{ controlId: string }>;
}>) {
    await preliminaryControlAuthorizationService.requirePreliminaryControlManageAll();

    const { controlId } = await params;

    return (
        <PreliminaryControlDocumentEditor
            controlId={controlId}
            type={
                ProcedureBatchPreliminaryControlDocumentType.RecommendationsReport
            }
        />
    );
}

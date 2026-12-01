import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ProcedurePublicationSectionPage,
    procedureAuthorizationService,
} from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.detail.steps.publicationFormTitle);
}

export default async function ProcedurePublicationSectionRoute({
    params,
}: Readonly<{
    params: Promise<{
        organizationId: string;
        procedureId: string;
        procedurePublicationId: string;
        sectionId: string;
    }>;
}>) {
    const { organizationId, procedureId, procedurePublicationId, sectionId } =
        await params;

    await procedureAuthorizationService.canManageProcedure(procedureId);

    return (
        <ProcedurePublicationSectionPage
            organizationId={organizationId}
            procedureId={procedureId}
            procedurePublicationId={procedurePublicationId}
            sectionId={sectionId}
        />
    );
}

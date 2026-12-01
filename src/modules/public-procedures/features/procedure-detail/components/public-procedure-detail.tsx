import { notFound } from "next/navigation";

import {
    getRequestLocale,
    getTranslator,
} from "@/building-blocks/application/localization";
import { publicProcedureDetailReadOnlyRepository } from "../infrastructure/public-procedure-detail-read-only-repository";
import { PublicProcedureBasicInfoSection } from "./public-procedure-basic-info-section";
import { PublicProcedureBatchSection } from "./public-procedure-batch-section";
import { PublicProcedureComplaintsSection } from "./public-procedure-complaints-section";
import { PublicProcedureDocumentsSection } from "./public-procedure-documents-section";
import { PublicProcedurePublicationsSection } from "./public-procedure-publications-section";
import { PublicProcedureSignedDecisionsSection } from "./public-procedure-signed-decisions-section";

export async function PublicProcedureDetail({
    procedureId,
    actions,
}: {
    readonly procedureId: string;
    readonly actions?: React.ReactNode;
}) {
    const locale = await getRequestLocale();
    const [t, detail, documents, complaints] = await Promise.all([
        getTranslator(locale),
        publicProcedureDetailReadOnlyRepository.findDetailById(procedureId),
        publicProcedureDetailReadOnlyRepository.findPublicDocumentsById(
            procedureId,
        ),
        publicProcedureDetailReadOnlyRepository.findPublicComplaintsById(
            procedureId,
        ),
    ]);

    if (!detail) {
        notFound();
    }

    return (
        <div className="grid gap-10">
            {actions && <div className="flex justify-end">{actions}</div>}
            <PublicProcedureBatchSection detail={detail} t={t} />
            <PublicProcedureBasicInfoSection
                detail={detail}
                locale={locale}
                t={t}
            />
            <PublicProcedurePublicationsSection
                publications={detail.publications}
                publishesToStateGazette={!detail.isAboveEuropeanThreshold}
                t={t}
            />
            <PublicProcedureSignedDecisionsSection
                decisions={detail.signedDecisions}
                t={t}
            />
            <PublicProcedureDocumentsSection documents={documents} t={t} />
            {complaints.length > 0 && (
                <PublicProcedureComplaintsSection
                    complaints={complaints}
                    t={t}
                />
            )}
        </div>
    );
}

import { notFound } from "next/navigation";

import {
    getRequestLocale,
    getTranslator,
} from "@/building-blocks/application/localization";
import { publicConcessionDetailReadOnlyRepository } from "../infrastructure/public-concession-detail-read-only-repository";
import { PublicConcessionBasicInfoSection } from "./public-concession-basic-info-section";
import { PublicConcessionBatchSection } from "./public-concession-batch-section";
import { PublicConcessionDocumentsSection } from "./public-concession-documents-section";
import { PublicConcessionExecutionInfoSection } from "./public-concession-execution-info-section";
import { PublicConcessionPublicationsSection } from "./public-concession-publications-section";
import { PublicConcessionSubcontractingContractsSection } from "./public-concession-subcontracting-contracts-section";
import { PublicConcessionTerminationInfoSection } from "./public-concession-termination-info-section";

export async function PublicConcessionDetail({
    concessionId,
    actions,
}: {
    readonly concessionId: string;
    readonly actions?: React.ReactNode;
}) {
    const locale = await getRequestLocale();
    const [
        t,
        detail,
        documents,
        executionInfos,
        terminationInfo,
        subcontractingContracts,
    ] = await Promise.all([
        getTranslator(locale),
        publicConcessionDetailReadOnlyRepository.findDetailById(concessionId),
        publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
            concessionId,
        ),
        publicConcessionDetailReadOnlyRepository.findPublishedExecutionInfosById(
            concessionId,
        ),
        publicConcessionDetailReadOnlyRepository.findPublishedTerminationInfoById(
            concessionId,
        ),
        publicConcessionDetailReadOnlyRepository.findSubcontractingContractsById(
            concessionId,
        ),
    ]);

    if (!detail) {
        notFound();
    }

    return (
        <div className="grid gap-10">
            {actions && <div className="flex justify-end">{actions}</div>}
            <PublicConcessionBatchSection detail={detail} t={t} />
            <PublicConcessionBasicInfoSection
                detail={detail}
                locale={locale}
                t={t}
            />
            <PublicConcessionPublicationsSection
                publications={detail.publications}
                t={t}
            />
            <PublicConcessionExecutionInfoSection
                executionInfos={executionInfos}
                t={t}
            />
            <PublicConcessionTerminationInfoSection
                t={t}
                terminationInfo={terminationInfo}
            />
            <PublicConcessionDocumentsSection documents={documents} t={t} />
            <PublicConcessionSubcontractingContractsSection
                contracts={subcontractingContracts}
                locale={locale}
                t={t}
            />
        </div>
    );
}

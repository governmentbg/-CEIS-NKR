import { notFound } from "next/navigation";

import {
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import {
    type ConcessionLaw,
    isLotFormConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { NkrMessage } from "@/components/common/nkr-message";
import { concessionAuthorizationService } from "../../../concession-authorization-service";
import {
    ConcessionPageShell,
    ConcessionStatus,
    getConcession,
} from "../../concession";
import { ensureConcessionDocumentsEditableIgnoringEnrichment } from "../application/ensure-concession-documents-editable/ensure-concession-documents-editable";
import { getConcessionDocuments } from "../application/get-concession-documents/get-concession-documents";
import {
    ConcessionDocumentType,
    isTerminationConcessionDocumentType,
} from "../domain/concession-document-type";
import { ConcessionContractSection } from "./concession-contract-section";
import {
    ConcessionDocumentGroup,
    findConcessionContractAnnexes,
    findConcessionContractDocument,
    toAvailableConcessionDocumentTypes,
    toConcessionDocumentGroups,
} from "./concession-document-grouping";
import { getConcessionDocumentTypeLabel } from "./concession-document-type-labels";
import { ConcessionDocumentsSections } from "./concession-documents-sections";
import { ConcessionTerminationSection } from "./concession-termination-section";
import { UploadConcessionDocumentDialog } from "./upload-concession-document-dialog";

const statusHintKeywords: Readonly<Record<ConcessionStatus, Keyword | null>> = {
    [ConcessionStatus.Draft]: null,
    [ConcessionStatus.PendingPublication]:
        str.concessions.documents.locked.pendingPublication,
    [ConcessionStatus.Open]: str.concessions.documents.locked.open,
    [ConcessionStatus.Terminated]: str.concessions.documents.locked.terminated,
    [ConcessionStatus.Deleted]: str.concessions.documents.locked.deleted,
};

// A ЗПБ/ЗВ concession waits on its Формуляр, never on a notice.
function statusHintKeyword(
    status: ConcessionStatus,
    law: ConcessionLaw,
): Keyword | null {
    if (
        status === ConcessionStatus.PendingPublication &&
        isLotFormConcessionLaw(law)
    ) {
        return str.concessions.documents.locked.pendingLotFormProcessing;
    }

    return statusHintKeywords[status];
}

interface DocumentTypeEditability {
    readonly registry: boolean;
    readonly other: boolean;
    readonly termination: boolean;
}

function isDocumentTypeEditable(
    type: ConcessionDocumentType,
    editability: DocumentTypeEditability,
): boolean {
    if (isTerminationConcessionDocumentType(type)) {
        return editability.termination;
    }

    if (type === ConcessionDocumentType.Other) {
        return editability.other;
    }

    return editability.registry;
}

export async function ConcessionDocumentsPage({
    organizationId,
    concessionId,
}: {
    readonly organizationId: string;
    readonly concessionId: string;
}) {
    const concession = await getConcession(concessionId);

    if (concession?.concedentOrganizationId !== organizationId) {
        notFound();
    }

    await concessionAuthorizationService.canManageConcession(concession);

    const [t, documents] = await Promise.all([
        getTranslator(),
        getConcessionDocuments(concessionId),
    ]);

    const [
        registryDocumentsEditable,
        otherDocumentsEditable,
        terminationDocumentsEditable,
    ] = await Promise.all([
        ensureConcessionDocumentsEditableIgnoringEnrichment(
            concession,
            ConcessionDocumentType.ContractOriginal,
        ),
        ensureConcessionDocumentsEditableIgnoringEnrichment(
            concession,
            ConcessionDocumentType.Other,
        ),
        ensureConcessionDocumentsEditableIgnoringEnrichment(
            concession,
            ConcessionDocumentType.TerminationAct,
        ),
    ]);
    const editability: DocumentTypeEditability = {
        registry: registryDocumentsEditable.isSuccess,
        other: otherDocumentsEditable.isSuccess,
        termination: terminationDocumentsEditable.isSuccess,
    };
    const canManageType = (type: ConcessionDocumentType) =>
        isDocumentTypeEditable(type, editability);
    const statusHint = statusHintKeyword(concession.status, concession.law);

    const documentGroups = toConcessionDocumentGroups(
        concession.law,
        concession.status,
        documents,
        concession.isAmendment,
    );
    const registryGroups = documentGroups.filter(
        (group) => group.group !== ConcessionDocumentGroup.Termination,
    );
    const terminationSection = documentGroups.find(
        (group) => group.group === ConcessionDocumentGroup.Termination,
    );

    const typeOptions = toAvailableConcessionDocumentTypes(
        concession.law,
        concession.status,
        documents,
        concession.isAmendment,
    )
        .filter(canManageType)
        .map((type) => ({
            label: t(getConcessionDocumentTypeLabel(type)),
            value: type,
        }));

    return (
        <ConcessionPageShell
            action={
                typeOptions.length > 0 && (
                    <UploadConcessionDocumentDialog
                        concessionId={concessionId}
                        typeOptions={typeOptions}
                    />
                )
            }
            title={str.concessions.detail.steps.documentsTitle}
        >
            <div className="flex flex-col gap-6">
                <p className="text-muted-foreground text-sm">
                    {t(str.concessions.documents.intro)}
                </p>

                {statusHint && (
                    <NkrMessage description={statusHint} variant="info" />
                )}

                <ConcessionContractSection
                    annexDocuments={findConcessionContractAnnexes(documents)}
                    canManage={registryDocumentsEditable.isSuccess}
                    concessionId={concessionId}
                    contractDocument={findConcessionContractDocument(documents)}
                    law={concession.law}
                />

                <ConcessionDocumentsSections
                    canManageType={canManageType}
                    concessionId={concessionId}
                    groups={registryGroups}
                    isAmendment={concession.isAmendment}
                    law={concession.law}
                />

                {terminationSection && (
                    <ConcessionTerminationSection
                        canManage={terminationDocumentsEditable.isSuccess}
                        concessionId={concessionId}
                        law={concession.law}
                        organizationId={organizationId}
                        section={terminationSection}
                    />
                )}
            </div>
        </ConcessionPageShell>
    );
}

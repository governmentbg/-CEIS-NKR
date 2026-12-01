import { notFound } from "next/navigation";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import { procedureAuthorizationService } from "../../../procedure-authorization-service";
import { getProcedure, ProcedurePageShell } from "../../procedure";
import { ensureProcedureDocumentsAddableIgnoringEnrichment } from "../application/ensure-procedure-documents-editable/ensure-procedure-documents-editable";
import { getProcedureDocuments } from "../application/get-procedure-documents/get-procedure-documents";
import { toAvailableProcedureDocumentTypes } from "./procedure-document-grouping";
import { getProcedureDocumentTypeLabel } from "./procedure-document-type-labels";
import { ProcedureDocumentsSections } from "./procedure-documents-sections";
import { UploadProcedureDocumentDialog } from "./upload-procedure-document-dialog";

export async function ProcedureDocumentsPage({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const procedure = await getProcedure(procedureId);

    if (procedure?.concedentOrganizationId !== organizationId) {
        notFound();
    }

    await procedureAuthorizationService.canManageProcedure(procedure);

    const [t, documents, addableResult] = await Promise.all([
        getTranslator(),
        getProcedureDocuments(procedureId),
        ensureProcedureDocumentsAddableIgnoringEnrichment(procedure),
    ]);

    // Reaching here means the manage permission is held, so an active amendment
    // freezing the originals is what turns the page read-only; without one, the
    // procedure's status and enrichment decide whether existing documents may
    // change too.
    const canAdd = addableResult.isSuccess;
    const canManage =
        canAdd && procedure.ensureExistingDocumentsEditable().isSuccess;
    const existingDocumentsLockedMessage = procedure.isAwaitingEnrichment
        ? str.common.migratedRecord.errors.awaitingEnrichment
        : str.procedures.errors.procedureDocumentsChangeRequiresAmendment;

    const typeOptions = toAvailableProcedureDocumentTypes(documents).map(
        (type) => ({
            label: t(getProcedureDocumentTypeLabel(type)),
            value: type,
        }),
    );

    return (
        <ProcedurePageShell
            action={
                canAdd && (
                    <UploadProcedureDocumentDialog
                        procedureId={procedureId}
                        typeOptions={typeOptions}
                    />
                )
            }
            title={str.procedures.detail.steps.documentsTitle}
        >
            <div className="flex flex-col gap-6">
                <p className="text-muted-foreground text-sm">
                    {t(str.procedures.documents.intro)}
                </p>

                {!canAdd && (
                    <NkrMessage
                        description={
                            str.procedures.errors
                                .procedureDocumentsLockedByAmendment
                        }
                        variant="info"
                    />
                )}

                {canAdd && !canManage && (
                    <NkrMessage
                        description={existingDocumentsLockedMessage}
                        variant="info"
                    />
                )}

                <ProcedureDocumentsSections
                    canManage={canManage}
                    documents={documents}
                    procedureId={procedureId}
                />
            </div>
        </ProcedurePageShell>
    );
}

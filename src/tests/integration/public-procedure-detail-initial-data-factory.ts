import { prisma } from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { addProcedureComplaintDecisionAction } from "../../modules/procedures/features/procedure-complaint/application/add-procedure-complaint-decision/add-procedure-complaint-decision.action";
import { createProcedureComplaintAction } from "../../modules/procedures/features/procedure-complaint/application/create-procedure-complaint/create-procedure-complaint.action";
import { fillProcedureComplaintAction } from "../../modules/procedures/features/procedure-complaint/application/fill-procedure-complaint/fill-procedure-complaint.action";
import { publishProcedureComplaintAction } from "../../modules/procedures/features/procedure-complaint/application/publish-procedure-complaint/publish-procedure-complaint.action";
import { ProcedureComplaintDecisionType } from "../../modules/procedures/features/procedure-complaint/domain/procedure-complaint-decision-type";
import {
    buildAddProcedureComplaintDecisionInput,
    buildFillProcedureComplaintInput,
    createComplaintPdfDocument,
} from "../../modules/procedures/features/procedure-complaint/tests/integration/procedure-complaint-initial-data-factory";
import { procedureComplaintTestingRepository } from "../../modules/procedures/features/procedure-complaint/tests/integration/procedure-complaint-testing-repository";
import { createProcedureDocumentAction } from "../../modules/procedures/features/procedure-documents/application/create-procedure-document/create-procedure-document.action";
import { updateProcedureDocumentCurrentVersionAction } from "../../modules/procedures/features/procedure-documents/application/update-procedure-document-current-version/update-procedure-document-current-version.action";
import { updateProcedureDocumentStatusAction } from "../../modules/procedures/features/procedure-documents/application/update-procedure-document-status/update-procedure-document-status.action";
import { ProcedureDocumentType } from "../../modules/procedures/features/procedure-documents/domain/procedure-document-type";
import { procedureDocumentTestingRepository } from "../../modules/procedures/features/procedure-documents/tests/integration/procedure-document-testing-repository";
import {
    procedureTestingRepository,
    publicProcedureTestingRepository,
} from "./public-procedure-register-initial-data-factory";

// Fixtures for the public procedure detail page, which reads across the
// procedures, core and concessions modules at once. They live outside
// `src/modules` for the same reason the register's factory does: they span
// modules that may not import each other.

export {
    createConcedentOfficer,
    createConcessionAmendmentAction,
    createConcessionForProcedure,
    createOpenedConcessionForProcedure,
    createProcedureAmendmentAction,
    createProcedureForOfficer,
    createPublishedProcedureForOfficer,
    createRepeatOfPublishedProcedure,
    procedureTestingRepository,
} from "./public-procedure-register-initial-data-factory";
export {
    ProcedureDocumentType,
    procedureComplaintTestingRepository,
    publicProcedureTestingRepository,
};

/**
 * A closing document uploaded under the registry file's id as its scope and
 * left on the open file, as an upload did before the closing report replaced
 * it. The file stays open: specs that need it closed with a controlled date
 * stamp it with `markBatchClosed`.
 */
export async function attachBatchClosingDocument(options: {
    readonly batchId: string;
}): Promise<{
    readonly documentId: string;
    readonly documentName: string;
}> {
    const { documentId, documentName } = await createComplaintPdfDocument(
        options.batchId,
    );
    await procedureTestingRepository.setBatchClosingDocument(
        options.batchId,
        documentId,
    );

    return { documentId, documentName };
}

export type ProcedureComplaintStage = "draft" | "filled" | "published";

/**
 * A complaint against the given procedure, driven through the real Server
 * Actions as far as the requested stage. Publishing never moves the procedure,
 * so a spec can publish a complaint without changing the procedure it belongs
 * to.
 */
export async function createComplaintForProcedure(options: {
    readonly procedureId: string;
    readonly stage: ProcedureComplaintStage;
}): Promise<{
    readonly procedureComplaintId: string;
    readonly complaintDocumentId: string;
    readonly complaintDocumentName: string;
}> {
    const createResult = await createProcedureComplaintAction({
        procedureId: options.procedureId,
    });
    expectSuccessResult(createResult);
    const { procedureComplaintId } = createResult.value;
    const { documentId, documentName } =
        await createComplaintPdfDocument(procedureComplaintId);
    const complaint = {
        procedureComplaintId,
        complaintDocumentId: documentId,
        complaintDocumentName: documentName,
    };

    if (options.stage === "draft") {
        return complaint;
    }

    const input = buildFillProcedureComplaintInput(
        procedureComplaintId,
        documentId,
    );
    expectSuccessResult(await fillProcedureComplaintAction(input));

    if (options.stage === "published") {
        expectSuccessResult(await publishProcedureComplaintAction(input));
    }

    return complaint;
}

/**
 * A decision or ruling on a published complaint, added through the real Server
 * Action with its document uploaded under the complaint's scope.
 */
export async function addDecisionToComplaint(options: {
    readonly procedureComplaintId: string;
    readonly type?: ProcedureComplaintDecisionType;
}): Promise<{
    readonly decisionId: string;
    readonly type: ProcedureComplaintDecisionType;
    readonly decisionNumber: string;
    readonly decisionDate: Date;
    readonly documentName: string;
}> {
    const decisionDocument = await createComplaintPdfDocument(
        options.procedureComplaintId,
    );
    const type = options.type ?? ProcedureComplaintDecisionType.Decision;
    const input = buildAddProcedureComplaintDecisionInput(
        options.procedureComplaintId,
        decisionDocument.documentId,
        { type },
    );
    const addResult = await addProcedureComplaintDecisionAction(input);
    expectSuccessResult(addResult);

    return {
        decisionId: addResult.value.decisionId,
        type,
        decisionNumber: input.decisionNumber as string,
        decisionDate: input.decisionDate as Date,
        documentName: decisionDocument.documentName,
    };
}

export type CreatedProcedureDocument = {
    readonly procedureDocumentId: string;
    readonly currentEntryId: string;
    readonly previousEntryId: string | null;
};

/**
 * A procedure document built through the real Server Actions, so the specs read
 * back the same shape production writes. A second version is added on request,
 * which is how a document comes to have a history at all.
 */
export async function createProcedureDocument(options: {
    readonly procedureId: string;
    readonly type: ProcedureDocumentType;
    readonly description: string;
    readonly withSecondVersion?: boolean;
    readonly isDocumentPublic?: boolean;
    readonly isPreviousVersionPublic?: boolean;
    readonly isDeleted?: boolean;
}): Promise<CreatedProcedureDocument> {
    const firstVersion = await createPublicImageDocument({
        scopeId: options.procedureId,
    });
    const createResult = await createProcedureDocumentAction({
        procedureId: options.procedureId,
        documentId: firstVersion.documentId,
        type: options.type,
        description: options.description,
    });
    expectSuccessResult(createResult);
    const { procedureDocumentId } = createResult.value;

    if (options.withSecondVersion) {
        const secondVersion = await createPublicImageDocument({
            scopeId: options.procedureId,
        });
        const updateResult = await updateProcedureDocumentCurrentVersionAction({
            procedureDocumentId,
            documentId: secondVersion.documentId,
        });
        expectSuccessResult(updateResult);
    }

    const entries =
        await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
            procedureDocumentId,
        );
    const currentEntry = entries.find((entry) => entry.activeUntil === null);
    const previousEntry = entries.find((entry) => entry.activeUntil !== null);

    if (!currentEntry) {
        throw new Error(
            `Expected procedure document ${procedureDocumentId} to have a current version.`,
        );
    }

    if (options.isPreviousVersionPublic === false) {
        if (!previousEntry) {
            throw new Error(
                "Expected a previous version to hide; pass withSecondVersion.",
            );
        }

        await procedureDocumentTestingRepository.markEntryPrivate(
            previousEntry.id,
        );
    }

    if (options.isDocumentPublic === false) {
        await procedureDocumentTestingRepository.markDocumentPrivate(
            procedureDocumentId,
        );
    }

    if (options.isDeleted) {
        const deleteResult = await updateProcedureDocumentStatusAction({
            procedureDocumentId,
        });
        expectSuccessResult(deleteResult);
    }

    return {
        procedureDocumentId,
        currentEntryId: currentEntry.id,
        previousEntryId: previousEntry?.id ?? null,
    };
}

/**
 * The Държавен вестник issue a concedent's officer confirms once the gazette
 * carries the notice. Stamped directly rather than driven through the
 * confirmation flow, whose own specs cover it; here it would only slow the read
 * assertions down.
 */
export async function confirmStateGazetteIssueOnNotice(options: {
    readonly procedureId: string;
    readonly stateGazetteIssueNumber: string;
    readonly stateGazetteIssueDate: Date;
}): Promise<void> {
    const { procedurePublicationId } =
        await publicProcedureTestingRepository.findConcessionNoticeId(
            options.procedureId,
        );

    await prisma.procedurePublication.update({
        where: { id: procedurePublicationId },
        data: {
            stateGazetteIssueNumber: options.stateGazetteIssueNumber,
            stateGazetteIssueDate: options.stateGazetteIssueDate,
        },
    });
}

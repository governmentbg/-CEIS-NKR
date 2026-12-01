import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createPreliminaryControlAction } from "../../application/create-preliminary-control/create-preliminary-control.action";
import { generatePreliminaryControlDocumentAction } from "../../application/generate-preliminary-control-document/generate-preliminary-control-document.action";
import { savePreliminaryControlDocumentAction } from "../../application/save-preliminary-control-document/save-preliminary-control-document.action";
import { ProcedureBatchPreliminaryControlDocumentType } from "../../domain/procedure-batch-preliminary-control-document-type";
import { preliminaryControlTestingRepository } from "./preliminary-control-testing-repository";

export const opinion = ProcedureBatchPreliminaryControlDocumentType.Opinion;

// Creates a control through the real Server Action; the caller must already be
// signed in as a user who manages all procedures.
export async function createControl(
    name = uniqueName("Предварителен контрол"),
): Promise<string> {
    const result = await createPreliminaryControlAction({ name });
    expectSuccessResult(result);

    return result.value.controlId;
}

// The concurrency token the editor holds: the active version's id and
// updatedAt as currently committed.
export async function loadToken(
    controlId: string,
    type: ProcedureBatchPreliminaryControlDocumentType = opinion,
): Promise<{ versionId: string; versionUpdatedAt: string }> {
    const active = await preliminaryControlTestingRepository.findActiveVersion(
        controlId,
        type,
    );

    return {
        versionId: active.id,
        versionUpdatedAt: active.updatedAt.toISOString(),
    };
}

export async function saveContent(
    controlId: string,
    htmlContent: string,
    type: ProcedureBatchPreliminaryControlDocumentType = opinion,
) {
    return savePreliminaryControlDocumentAction({
        controlId,
        type,
        htmlContent,
        ...(await loadToken(controlId, type)),
    });
}

export async function generateContent(
    controlId: string,
    htmlContent: string,
    type: ProcedureBatchPreliminaryControlDocumentType = opinion,
) {
    return generatePreliminaryControlDocumentAction({
        controlId,
        type,
        htmlContent,
        ...(await loadToken(controlId, type)),
    });
}

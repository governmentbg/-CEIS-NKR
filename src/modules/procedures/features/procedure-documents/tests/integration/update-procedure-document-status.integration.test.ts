import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
} from "../../../procedure/tests/integration/procedure-initial-data-factory";
import { createProcedureDocumentAction } from "../../application/create-procedure-document/create-procedure-document.action";
import { updateProcedureDocumentStatusAction } from "../../application/update-procedure-document-status/update-procedure-document-status.action";
import { ProcedureDocumentStatus } from "../../domain/procedure-document-status";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";
import { procedureDocumentTestingRepository } from "./procedure-document-testing-repository";

describe("updateProcedureDocumentStatusAction", () => {
    describe("success", () => {
        it("deletes a non-required document", async () => {
            // Arrange
            const { procedureDocumentId } = await createDocument(
                ProcedureDocumentType.DocumentationAnnexes,
            );

            // Act
            const result = await updateProcedureDocumentStatusAction({
                procedureDocumentId,
            });

            // Assert
            expectSuccessResult(result);
            const document =
                await procedureDocumentTestingRepository.findById(
                    procedureDocumentId,
                );
            expect(document?.status).toBe(ProcedureDocumentStatus.Deleted);
        });
    });

    describe("failure", () => {
        it("blocks deleting the last required document of its type", async () => {
            // Arrange
            const { procedureDocumentId } = await createDocument(
                ProcedureDocumentType.ConcessionJustification,
            );

            // Act
            const result = await updateProcedureDocumentStatusAction({
                procedureDocumentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const document =
                await procedureDocumentTestingRepository.findById(
                    procedureDocumentId,
                );
            expect(document?.status).toBe(ProcedureDocumentStatus.Active);
        });
    });
});

async function createDocument(
    type: ProcedureDocumentType,
): Promise<{ readonly procedureDocumentId: string }> {
    await createConcedentOfficer({
        organizationName: uniqueName("Org"),
        concedentName: uniqueName("Concedent"),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName("Concession"),
    });
    const { documentId } = await createPublicImageDocument({
        scopeId: procedureId,
    });
    const result = await createProcedureDocumentAction({
        procedureId,
        documentId,
        type,
        description: uniqueName("Description"),
    });
    expectSuccessResult(result);

    return { procedureDocumentId: result.value.procedureDocumentId };
}

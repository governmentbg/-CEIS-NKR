import { describe, it } from "vitest";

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
import { validateProcedureDocuments } from "../../application/validate-procedure-documents/validate-procedure-documents";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

describe("validateProcedureDocuments", () => {
    describe("success", () => {
        it("passes once every required type has an active document", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Org"),
                concedentName: uniqueName("Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Concession"),
            });
            await attachDocument(
                procedureId,
                ProcedureDocumentType.ConcessionDocumentation,
            );
            await attachDocument(
                procedureId,
                ProcedureDocumentType.ConcessionJustification,
            );

            // Act
            const result = await validateProcedureDocuments(procedureId);

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("reports each missing required type", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Org"),
                concedentName: uniqueName("Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Concession"),
            });

            // Act
            const result = await validateProcedureDocuments(procedureId);

            // Assert
            expectFailureResult(result, {
                issuePaths: [
                    ["type", ProcedureDocumentType.ConcessionDocumentation],
                    ["type", ProcedureDocumentType.ConcessionJustification],
                ],
            });
        });
    });
});

async function attachDocument(
    procedureId: string,
    type: ProcedureDocumentType,
): Promise<void> {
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
}

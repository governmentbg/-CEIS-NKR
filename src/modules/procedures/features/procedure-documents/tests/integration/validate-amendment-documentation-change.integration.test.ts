import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createProcedureAmendmentAction } from "../../../procedure/application/create-procedure-amendment/create-procedure-amendment.action";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
} from "../../../procedure/tests/integration/procedure-initial-data-factory";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { createProcedureDocumentAction } from "../../application/create-procedure-document/create-procedure-document.action";
import { updateProcedureDocumentCurrentVersionAction } from "../../application/update-procedure-document-current-version/update-procedure-document-current-version.action";
import { updateProcedureDocumentStatusAction } from "../../application/update-procedure-document-status/update-procedure-document-status.action";
import { validateAmendmentDocumentationChange } from "../../application/validate-amendment-documentation-change/validate-amendment-documentation-change";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";
import { procedureDocumentTestingRepository } from "./procedure-document-testing-repository";

describe("validateAmendmentDocumentationChange", () => {
    describe("success", () => {
        it("accepts a document uploaded inside the amendment", async () => {
            // Arrange
            const { amendmentProcedureId } =
                await createAmendmentWithCopiedDocument();
            await attachDocument(
                amendmentProcedureId,
                ProcedureDocumentType.AmendedDocumentation,
            );

            // Act
            const result =
                await validateAmendmentDocumentationChange(
                    amendmentProcedureId,
                );

            // Assert
            expectSuccessResult(result);
        });

        it("accepts a new version uploaded onto a copied document", async () => {
            // Arrange
            const { amendmentProcedureId, copiedProcedureDocumentId } =
                await createAmendmentWithCopiedDocument();
            const { documentId } = await createPublicImageDocument({
                scopeId: amendmentProcedureId,
            });
            expectSuccessResult(
                await updateProcedureDocumentCurrentVersionAction({
                    procedureDocumentId: copiedProcedureDocumentId,
                    documentId,
                }),
            );

            // Act
            const result =
                await validateAmendmentDocumentationChange(
                    amendmentProcedureId,
                );

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects an amendment holding only untouched copies of the original's documents", async () => {
            // Arrange
            const { amendmentProcedureId } =
                await createAmendmentWithCopiedDocument();

            // Act
            const result =
                await validateAmendmentDocumentationChange(
                    amendmentProcedureId,
                );

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.amendmentDocumentationChangeMissing,
            );
        });

        it("rejects an amendment whose only uploaded document was deleted again", async () => {
            // Arrange
            const { amendmentProcedureId } =
                await createAmendmentWithCopiedDocument();
            const procedureDocumentId = await attachDocument(
                amendmentProcedureId,
                ProcedureDocumentType.AmendedDocumentation,
            );
            expectSuccessResult(
                await updateProcedureDocumentStatusAction({
                    procedureDocumentId,
                }),
            );

            // Act
            const result =
                await validateAmendmentDocumentationChange(
                    amendmentProcedureId,
                );

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.amendmentDocumentationChangeMissing,
            );
        });
    });
});

async function createAmendmentWithCopiedDocument(): Promise<{
    readonly amendmentProcedureId: string;
    readonly copiedProcedureDocumentId: string;
}> {
    await createConcedentOfficer({
        organizationName: uniqueName("Org"),
        concedentName: uniqueName("Concedent"),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName("Concession"),
    });
    await attachDocument(
        procedureId,
        ProcedureDocumentType.ConcessionJustification,
    );
    expectSuccessResult(
        await createProcedurePublicationAction({ procedureId }),
    );
    await procedureTestingRepository.markOpenForSubmission(
        procedureId,
        uniqueName("PROC").replace(" ", "-"),
    );

    const amendmentResult = await createProcedureAmendmentAction({
        procedureId,
    });
    expectSuccessResult(amendmentResult);
    const amendmentProcedureId = amendmentResult.value.amendmentId;

    const [copiedDocument] =
        await procedureDocumentTestingRepository.findByProcedureId(
            amendmentProcedureId,
        );
    if (!copiedDocument) {
        throw new Error(
            "Expected the amendment to copy the original's document.",
        );
    }

    return {
        amendmentProcedureId,
        copiedProcedureDocumentId: copiedDocument.id,
    };
}

async function attachDocument(
    procedureId: string,
    type: ProcedureDocumentType,
): Promise<string> {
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

    return result.value.procedureDocumentId;
}

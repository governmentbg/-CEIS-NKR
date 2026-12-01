import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    attachRequiredConcessionDocuments,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
    specialLawConcessionCoordinates,
} from "../../../../tests/integration/concession-initial-data-factory";
import { updateSpecialLawConcessionBasicDataAction } from "../../../concession";
import { createConcessionAmendmentAction } from "../../../concession/application/create-concession-amendment/create-concession-amendment.action";
import { createConcessionDocumentAction } from "../../../concession-documents/application/create-concession-document/create-concession-document.action";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { getConcessionAmendmentComparisonData } from "../../application/get-concession-amendment-comparison-data/get-concession-amendment-comparison-data";

// A ЗУЧК concession in force with the documents its law requires, which is the
// state an amendment starts from.
async function createConcessionInForce(
    concessionName: string,
    concedentName = uniqueName("Comparison Concedent"),
): Promise<{
    readonly concessionId: string;
}> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Comparison Municipality"),
        concedentName: uniqueName("Comparison Concedent Profile"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        concessionName,
    });
    await completeSpecialLawConcessionData({ concessionId });
    expectSuccessResult(
        await updateSpecialLawConcessionBasicDataAction({
            concessionId,
            concessionName,
            concedentName,
            ...specialLawConcessionCoordinates,
        }),
    );
    await attachRequiredConcessionDocuments({
        concessionId,
        law: ConcessionLaw.Zuchk,
    });
    await forceOpenConcession({ concessionId });

    return { concessionId };
}

describe("getConcessionAmendmentComparisonData", () => {
    describe("failure", () => {
        it("returns a failure when the given concession id is not an amendment", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce(
                uniqueName("Comparison Non-Amendment"),
            );

            // Act
            const result =
                await getConcessionAmendmentComparisonData(concessionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notAnAmendment,
            );
        });
    });

    describe("success", () => {
        it("returns the amendment's data and documents beside the original's, headed by the original's concedent name", async () => {
            // Arrange
            const originalConcessionName = uniqueName("Comparison Original");
            const originalConcedentName = uniqueName("Comparison Concedent");
            const { concessionId } = await createConcessionInForce(
                originalConcessionName,
                originalConcedentName,
            );
            const amendmentResult = await createConcessionAmendmentAction({
                concessionId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;

            const editedConcessionName = uniqueName("Comparison Edited");
            const editedConcedentName = uniqueName(
                "Comparison Renamed Concedent",
            );
            const basicDataUpdateResult =
                await updateSpecialLawConcessionBasicDataAction({
                    concessionId: amendmentId,
                    concessionName: editedConcessionName,
                    concedentName: editedConcedentName,
                    ...specialLawConcessionCoordinates,
                });
            expectSuccessResult(basicDataUpdateResult);

            const extraDocumentDescription = uniqueName(
                "Допълнително споразумение",
            );
            const { documentId: extraDocumentId } =
                await createPublicImageDocument({ scopeId: amendmentId });
            const attachDocumentResult = await createConcessionDocumentAction({
                concessionId: amendmentId,
                documentId: extraDocumentId,
                type: ConcessionDocumentType.AmendmentAgreement,
                description: extraDocumentDescription,
            });
            expectSuccessResult(attachDocumentResult);

            // Act
            const result =
                await getConcessionAmendmentComparisonData(amendmentId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.header.concessionName).toBe(
                originalConcessionName,
            );
            expect(result.value.header.concedentName).toBe(
                originalConcedentName,
            );
            expect(result.value.amendmentBasicData.concedentName).toBe(
                editedConcedentName,
            );
            expect(result.value.originalBasicData.concessionName).toBe(
                originalConcessionName,
            );
            expect(result.value.amendmentBasicData.concessionName).toBe(
                editedConcessionName,
            );

            expect(result.value.originalDocuments.length).toBeGreaterThan(0);
            for (const document of result.value.originalDocuments) {
                expect(document.sourceConcessionDocumentId).toBeNull();
            }

            const extraDocument = result.value.amendmentDocuments.find(
                (document) => document.description === extraDocumentDescription,
            );
            expect(extraDocument).toBeDefined();
            expect(extraDocument?.sourceConcessionDocumentId).toBeNull();
            expect(result.value.amendmentDocuments).toHaveLength(
                result.value.originalDocuments.length + 1,
            );
        });
    });
});

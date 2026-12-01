import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    createConcessionOfficer,
    createOfficerWithSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionDocumentAction } from "../../application/create-concession-document/create-concession-document.action";
import { getConcessionDocuments } from "../../application/get-concession-documents/get-concession-documents";
import { updateConcessionDocumentStatusAction } from "../../application/update-concession-document-status/update-concession-document-status.action";
import { ConcessionDocumentType } from "../../domain/concession-document-type";

async function attachDocument(options: {
    readonly concessionId: string;
    readonly type: ConcessionDocumentType;
}): Promise<{ readonly concessionDocumentId: string }> {
    const { documentId } = await createPublicImageDocument({
        scopeId: options.concessionId,
    });
    const result = await createConcessionDocumentAction({
        concessionId: options.concessionId,
        documentId,
        type: options.type,
        description: uniqueName("Документ"),
    });
    expectSuccessResult(result);

    return { concessionDocumentId: result.value.concessionDocumentId };
}

describe("getConcessionDocuments", () => {
    describe("success", () => {
        it("excludes a soft-deleted document from the page", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const kept = await attachDocument({
                concessionId,
                type: ConcessionDocumentType.ContractAnnex,
            });
            const removed = await attachDocument({
                concessionId,
                type: ConcessionDocumentType.Other,
            });
            expectSuccessResult(
                await updateConcessionDocumentStatusAction({
                    concessionDocumentId: removed.concessionDocumentId,
                }),
            );

            // Act
            const documents = await getConcessionDocuments(concessionId);

            // Assert
            expect(documents.map((document) => document.id)).toEqual([
                kept.concessionDocumentId,
            ]);
        });

        it("returns the contract with every version, newest first", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { concessionDocumentId } = await attachDocument({
                concessionId,
                type: ConcessionDocumentType.ContractOriginal,
            });
            const revision = await createPublicImageDocument({
                scopeId: concessionId,
            });
            expectSuccessResult(
                await createConcessionDocumentAction({
                    concessionId,
                    documentId: revision.documentId,
                    type: ConcessionDocumentType.ContractOriginal,
                    description: uniqueName("Договор"),
                }),
            );

            // Act
            const documents = await getConcessionDocuments(concessionId);

            // Assert
            const contract = documents.find(
                (document) => document.id === concessionDocumentId,
            );
            expect(contract?.versions).toHaveLength(2);
            expect(
                contract?.versions.filter((version) => version.isActive),
            ).toHaveLength(1);
            expect(contract?.versions[0]?.documentId).toBe(revision.documentId);
        });
    });
});

describe("updateConcessionDocumentStatusAction", () => {
    describe("failure", () => {
        it("refuses to delete the contract, the only document the register must hold", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { concessionDocumentId } = await attachDocument({
                concessionId,
                type: ConcessionDocumentType.ContractOriginal,
            });

            // Act
            const result = await updateConcessionDocumentStatusAction({
                concessionDocumentId,
            });

            // Assert
            expectFailureResult(result);
            const documents = await getConcessionDocuments(concessionId);
            expect(documents.map((document) => document.id)).toEqual([
                concessionDocumentId,
            ]);
        });

        it("forbids an officer of another concedent on the concession's document", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { concessionDocumentId } = await attachDocument({
                concessionId,
                type: ConcessionDocumentType.Other,
            });
            await createConcessionOfficer({
                organizationName: uniqueName("Foreign Municipality"),
                concedentName: uniqueName("Foreign Beaches Concedent"),
            });

            // Act & Assert
            await expect(
                updateConcessionDocumentStatusAction({
                    concessionDocumentId,
                }),
            ).rejects.toThrow();
        });
    });
});

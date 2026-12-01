import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    beginConcessionPublication,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createOfficerWithSpecialLawConcession,
    createProcedureBornConcession,
    createSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionDocumentAction } from "../../application/create-concession-document/create-concession-document.action";
import { ConcessionDocumentStatus } from "../../domain/concession-document-status";
import { ConcessionDocumentType } from "../../domain/concession-document-type";
import { concessionDocumentTestingRepository } from "./concession-document-testing-repository";

describe("createConcessionDocumentAction", () => {
    describe("success", () => {
        it("creates a public, active document with an initial active entry", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { documentId } = await createPublicImageDocument({
                scopeId: concessionId,
            });
            const description = uniqueName("Концесионен договор");

            // Act
            const result = await createConcessionDocumentAction({
                concessionId,
                documentId,
                type: ConcessionDocumentType.ContractOriginal,
                description,
            });

            // Assert
            expectSuccessResult(result);
            const document = await concessionDocumentTestingRepository.findById(
                result.value.concessionDocumentId,
            );
            expect(document?.isPublic).toBe(true);
            expect(document?.status).toBe(ConcessionDocumentStatus.Active);
            expect(document?.description).toBe(description);
            const entries =
                await concessionDocumentTestingRepository.findEntriesByConcessionDocumentId(
                    result.value.concessionDocumentId,
                );
            expect(entries).toHaveLength(1);
            expect(entries[0]?.documentId).toBe(documentId);
            expect(entries[0]?.activeUntil).toBeNull();
        });

        it("keeps the contract to a single document row and revises it through entries", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const original = await createPublicImageDocument({
                scopeId: concessionId,
            });
            const revision = await createPublicImageDocument({
                scopeId: concessionId,
            });

            // Act
            const originalResult = await createConcessionDocumentAction({
                concessionId,
                documentId: original.documentId,
                type: ConcessionDocumentType.ContractOriginal,
                description: uniqueName("Договор"),
            });
            const revisionResult = await createConcessionDocumentAction({
                concessionId,
                documentId: revision.documentId,
                type: ConcessionDocumentType.ContractOriginal,
                description: uniqueName("Договор"),
            });

            // Assert
            expectSuccessResult(originalResult);
            expectSuccessResult(revisionResult);
            expect(originalResult.value.concessionDocumentId).toBe(
                revisionResult.value.concessionDocumentId,
            );
            const documents =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(documents).toHaveLength(1);
            const entries =
                await concessionDocumentTestingRepository.findEntriesByConcessionDocumentId(
                    originalResult.value.concessionDocumentId,
                );
            expect(entries).toHaveLength(2);
            const activeEntries = entries.filter(
                (entry) => entry.activeUntil === null,
            );
            expect(activeEntries).toHaveLength(1);
            expect(activeEntries[0]?.documentId).toBe(revision.documentId);
        });

        it("creates a separate document per upload for a repeatable type", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const first = await createPublicImageDocument({
                scopeId: concessionId,
            });
            const second = await createPublicImageDocument({
                scopeId: concessionId,
            });

            // Act
            const firstResult = await createConcessionDocumentAction({
                concessionId,
                documentId: first.documentId,
                type: ConcessionDocumentType.ContractAnnex,
                description: uniqueName("Приложение"),
            });
            const secondResult = await createConcessionDocumentAction({
                concessionId,
                documentId: second.documentId,
                type: ConcessionDocumentType.ContractAnnex,
                description: uniqueName("Приложение"),
            });

            // Assert
            expectSuccessResult(firstResult);
            expectSuccessResult(secondResult);
            const documents =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(documents).toHaveLength(2);
        });
    });

    describe("failure", () => {
        it("rejects the grant decision ЗУЧК does not know", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { documentId } = await createPublicImageDocument({
                scopeId: concessionId,
            });

            // Act
            const result = await createConcessionDocumentAction({
                concessionId,
                documentId,
                type: ConcessionDocumentType.GrantDecision,
                description: uniqueName("Решение"),
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["type"]],
            });
            const documents =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("rejects the selection decision ЗК leaves on the procedure", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("State Agency"),
                concedentName: uniqueName("State Agency Concedent"),
            });
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                isAboveEuropeanThreshold: false,
                concessionName: uniqueName("Концесия от процедура"),
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: concessionId,
            });

            // Act
            const result = await createConcessionDocumentAction({
                concessionId,
                documentId,
                type: ConcessionDocumentType.SelectionDecision,
                description: uniqueName("Решение"),
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["type"]],
            });
            const documents =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("refuses an upload once the concession has left Draft", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { documentId } = await createPublicImageDocument({
                scopeId: concessionId,
            });
            await completeSpecialLawConcessionData({ concessionId });
            await beginConcessionPublication({ concessionId });

            // Act
            const result = await createConcessionDocumentAction({
                concessionId,
                documentId,
                type: ConcessionDocumentType.ContractOriginal,
                description: uniqueName("Договор"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const documents =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("rejects a document scoped to a different concession", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Seaside Municipality"),
                concedentName: uniqueName("Seaside Beaches Concedent"),
            });
            const target = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Target"),
            });
            const other = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Other"),
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: other.concessionId,
            });

            // Act
            const result = await createConcessionDocumentAction({
                concessionId: target.concessionId,
                documentId,
                type: ConcessionDocumentType.ContractOriginal,
                description: uniqueName("Договор"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("forbids an officer of another concedent", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { documentId } = await createPublicImageDocument({
                scopeId: concessionId,
            });
            await createConcessionOfficer({
                organizationName: uniqueName("Foreign Municipality"),
                concedentName: uniqueName("Foreign Beaches Concedent"),
            });

            // Act & Assert
            await expect(
                createConcessionDocumentAction({
                    concessionId,
                    documentId,
                    type: ConcessionDocumentType.ContractOriginal,
                    description: uniqueName("Договор"),
                }),
            ).rejects.toThrow();
        });
    });
});

describe("ConcessionLaw document applicability", () => {
    describe("success", () => {
        it.each([
            {
                law: ConcessionLaw.Zuchk,
                type: ConcessionDocumentType.SelectionDecision,
            },
            {
                law: ConcessionLaw.Zv,
                type: ConcessionDocumentType.SelectionDecision,
            },
            {
                law: ConcessionLaw.Zpb,
                type: ConcessionDocumentType.GrantDecision,
            },
        ])(
            "persists the awarding decision $law accepts",
            async ({ law, type }) => {
                // Arrange
                const { organizationId } = await createConcessionOfficer({
                    organizationName: uniqueName("Municipality"),
                    concedentName: uniqueName("Concedent"),
                });
                const { concessionId } = await createSpecialLawConcession({
                    concedentOrganizationId: organizationId,
                    law,
                    concessionName: uniqueName("Концесия"),
                });
                const { documentId } = await createPublicImageDocument({
                    scopeId: concessionId,
                });

                // Act
                const result = await createConcessionDocumentAction({
                    concessionId,
                    documentId,
                    type,
                    description: uniqueName("Решение"),
                });

                // Assert
                expectSuccessResult(result);
                const document =
                    await concessionDocumentTestingRepository.findById(
                        result.value.concessionDocumentId,
                    );
                expect(document?.type).toBe(type);
            },
        );
    });
});

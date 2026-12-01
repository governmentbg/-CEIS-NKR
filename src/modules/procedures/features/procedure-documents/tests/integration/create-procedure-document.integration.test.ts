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
import { ProcedureDocumentStatus } from "../../domain/procedure-document-status";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";
import { procedureDocumentTestingRepository } from "./procedure-document-testing-repository";

describe("createProcedureDocumentAction", () => {
    describe("success", () => {
        it("creates a public, active document with an initial active entry", async () => {
            // Arrange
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
            const description = uniqueName("Documentation");

            // Act
            const result = await createProcedureDocumentAction({
                procedureId,
                documentId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description,
            });

            // Assert
            expectSuccessResult(result);
            const document = await procedureDocumentTestingRepository.findById(
                result.value.procedureDocumentId,
            );
            expect(document?.isPublic).toBe(true);
            expect(document?.status).toBe(ProcedureDocumentStatus.Active);
            expect(document?.description).toBe(description);
            const entries =
                await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
                    result.value.procedureDocumentId,
                );
            expect(entries).toHaveLength(1);
            expect(entries[0]?.documentId).toBe(documentId);
            expect(entries[0]?.activeUntil).toBeNull();
        });

        it("creates a separate document per upload for a multiple-upload type", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Org"),
                concedentName: uniqueName("Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Concession"),
            });
            const first = await createPublicImageDocument({
                scopeId: procedureId,
            });
            const second = await createPublicImageDocument({
                scopeId: procedureId,
            });

            // Act
            const firstResult = await createProcedureDocumentAction({
                procedureId,
                documentId: first.documentId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: uniqueName("First"),
            });
            const secondResult = await createProcedureDocumentAction({
                procedureId,
                documentId: second.documentId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: uniqueName("Second"),
            });

            // Assert
            expectSuccessResult(firstResult);
            expectSuccessResult(secondResult);
            const documents =
                await procedureDocumentTestingRepository.findByProcedureId(
                    procedureId,
                );
            expect(documents).toHaveLength(2);
        });

        it("replaces the current version for a single-upload type", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Org"),
                concedentName: uniqueName("Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Concession"),
            });
            const first = await createPublicImageDocument({
                scopeId: procedureId,
            });
            const second = await createPublicImageDocument({
                scopeId: procedureId,
            });

            // Act
            const firstResult = await createProcedureDocumentAction({
                procedureId,
                documentId: first.documentId,
                type: ProcedureDocumentType.ConcessionJustification,
                description: uniqueName("Justification"),
            });
            const secondResult = await createProcedureDocumentAction({
                procedureId,
                documentId: second.documentId,
                type: ProcedureDocumentType.ConcessionJustification,
                description: uniqueName("Justification"),
            });

            // Assert
            expectSuccessResult(firstResult);
            expectSuccessResult(secondResult);
            expect(firstResult.value.procedureDocumentId).toBe(
                secondResult.value.procedureDocumentId,
            );
            const documents =
                await procedureDocumentTestingRepository.findByProcedureId(
                    procedureId,
                );
            expect(documents).toHaveLength(1);
            const entries =
                await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
                    firstResult.value.procedureDocumentId,
                );
            expect(entries).toHaveLength(2);
            const activeEntries = entries.filter(
                (entry) => entry.activeUntil === null,
            );
            expect(activeEntries).toHaveLength(1);
            expect(activeEntries[0]?.documentId).toBe(second.documentId);
        });
    });

    describe("failure", () => {
        it("forbids a concedent that cannot manage the procedure", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("OwnerOrg"),
                concedentName: uniqueName("OwnerConcedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Concession"),
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: procedureId,
            });
            await createConcedentOfficer({
                organizationName: uniqueName("OtherOrg"),
                concedentName: uniqueName("OtherConcedent"),
            });

            // Act / Assert
            await expect(
                createProcedureDocumentAction({
                    procedureId,
                    documentId,
                    type: ProcedureDocumentType.ConcessionDocumentation,
                    description: uniqueName("Documentation"),
                }),
            ).rejects.toThrow();
        });

        it("rejects a document scoped to a different procedure", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Org"),
                concedentName: uniqueName("Concedent"),
            });
            const target = await createProcedureForOfficer({
                concessionName: uniqueName("Target"),
            });
            const other = await createProcedureForOfficer({
                concessionName: uniqueName("Other"),
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: other.procedureId,
            });

            // Act
            const result = await createProcedureDocumentAction({
                procedureId: target.procedureId,
                documentId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: uniqueName("Documentation"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

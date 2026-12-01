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
    attachConcessionDocument,
    createOfficerWithSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { terminateConcession } from "../../../concession/application/terminate-concession/terminate-concession";
import { createConcessionDocumentAction } from "../../application/create-concession-document/create-concession-document.action";
import { updateConcessionDocumentCurrentVersionAction } from "../../application/update-concession-document-current-version/update-concession-document-current-version.action";
import { updateConcessionDocumentDescriptionAction } from "../../application/update-concession-document-description/update-concession-document-description.action";
import { updateConcessionDocumentStatusAction } from "../../application/update-concession-document-status/update-concession-document-status.action";
import { validateConcessionDocuments } from "../../application/validate-concession-documents/validate-concession-documents";
import { ConcessionDocumentStatus } from "../../domain/concession-document-status";
import { ConcessionDocumentType } from "../../domain/concession-document-type";
import { concessionDocumentTestingRepository } from "./concession-document-testing-repository";

const terminatedOn = new Date("2026-09-30T00:00:00.000Z");

describe("createConcessionDocumentAction termination window", () => {
    describe("success", () => {
        it.each([
            ConcessionDocumentType.TerminationAct,
            ConcessionDocumentType.HandoverProtocol,
            ConcessionDocumentType.TerminationOther,
        ])("attaches a %s while the concession is in force", async (type) => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await forceOpenConcession({ concessionId });
            const { documentId } = await createPublicImageDocument({
                scopeId: concessionId,
            });
            const description = uniqueName("Прекратяване");

            // Act
            const result = await createConcessionDocumentAction({
                concessionId,
                documentId,
                type,
                description,
            });

            // Assert
            expectSuccessResult(result);
            const document = await concessionDocumentTestingRepository.findById(
                result.value.concessionDocumentId,
            );
            expect(document?.type).toBe(type);
            expect(document?.status).toBe(ConcessionDocumentStatus.Active);
        });

        it("keeps each termination act a separate document rather than a new version of the first", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await forceOpenConcession({ concessionId });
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
                type: ConcessionDocumentType.TerminationAct,
                description: uniqueName("Акт"),
            });
            const secondResult = await createConcessionDocumentAction({
                concessionId,
                documentId: second.documentId,
                type: ConcessionDocumentType.TerminationAct,
                description: uniqueName("Акт"),
            });

            // Assert
            expectSuccessResult(firstResult);
            expectSuccessResult(secondResult);
            expect(firstResult.value.concessionDocumentId).not.toBe(
                secondResult.value.concessionDocumentId,
            );
        });
    });

    describe("failure", () => {
        it("refuses a termination act while the concession is still a draft", async () => {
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
                type: ConcessionDocumentType.TerminationAct,
                description: uniqueName("Акт"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const documents =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("refuses the contract once the concession is in force, keeping the published set frozen", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await forceOpenConcession({ concessionId });
            const { documentId } = await createPublicImageDocument({
                scopeId: concessionId,
            });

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
    });
});

describe("concession document write paths after termination", () => {
    describe("failure", () => {
        it("refuses every write path once the concession is terminated", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { concessionDocumentId: contractDocumentId } =
                await attachConcessionDocument({
                    concessionId,
                    type: ConcessionDocumentType.ContractOriginal,
                });
            await forceOpenConcession({ concessionId });
            const { concessionDocumentId: terminationDocumentId } =
                await attachConcessionDocument({
                    concessionId,
                    type: ConcessionDocumentType.TerminationAct,
                });
            expectSuccessResult(
                await terminateConcession(concessionId, terminatedOn),
            );
            const { documentId } = await createPublicImageDocument({
                scopeId: concessionId,
            });

            // Act
            const results = {
                create: await createConcessionDocumentAction({
                    concessionId,
                    documentId,
                    type: ConcessionDocumentType.TerminationOther,
                    description: uniqueName("Друг документ"),
                }),
                newVersion: await updateConcessionDocumentCurrentVersionAction({
                    concessionDocumentId: terminationDocumentId,
                    documentId,
                }),
                description: await updateConcessionDocumentDescriptionAction({
                    concessionDocumentId: terminationDocumentId,
                    description: uniqueName("Друго описание"),
                }),
                delete: await updateConcessionDocumentStatusAction({
                    concessionDocumentId: terminationDocumentId,
                }),
                contractNewVersion:
                    await updateConcessionDocumentCurrentVersionAction({
                        concessionDocumentId: contractDocumentId,
                        documentId,
                    }),
            };

            // Assert
            expectFailureResult(results.create, { kind: failureKind.state });
            expectFailureResult(results.newVersion, {
                kind: failureKind.state,
            });
            expectFailureResult(results.description, {
                kind: failureKind.state,
            });
            expectFailureResult(results.delete, { kind: failureKind.state });
            expectFailureResult(results.contractNewVersion, {
                kind: failureKind.state,
            });
            const terminationDocument =
                await concessionDocumentTestingRepository.findById(
                    terminationDocumentId,
                );
            expect(terminationDocument?.status).toBe(
                ConcessionDocumentStatus.Active,
            );
            expect(terminationDocument?.isPublic).toBe(true);
        });
    });
});

describe("validateConcessionDocuments with termination types", () => {
    describe("success", () => {
        it("passes the publish gate with the required set attached, whatever termination documents exist", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.ContractOriginal,
            });
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.TerminationAct,
            });

            // Act
            const result = await validateConcessionDocuments(
                concessionId,
                ConcessionLaw.Zuchk,
            );

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("still reports the missing required set when only a termination document is attached", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.TerminationAct,
            });

            // Act
            const result = await validateConcessionDocuments(
                concessionId,
                ConcessionLaw.Zuchk,
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["type", ConcessionDocumentType.ContractOriginal]],
            });
        });
    });
});

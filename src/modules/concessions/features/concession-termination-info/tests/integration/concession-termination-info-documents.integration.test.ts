import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { applicationLogOperationType } from "@/building-blocks/application-log";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { attachConcessionTerminationInfoSignedDocumentAction } from "../../application/attach-concession-termination-info-signed-document/attach-concession-termination-info-signed-document.action";
import { generateConcessionTerminationInfoDocumentAction } from "../../application/generate-concession-termination-info-document/generate-concession-termination-info-document.action";
import { removeConcessionTerminationInfoSignedDocumentAction } from "../../application/remove-concession-termination-info-signed-document/remove-concession-termination-info-signed-document.action";
import { ConcessionTerminationInfoDocumentStatus } from "../../domain/concession-termination-info-document-status";
import { ConcessionTerminationInfoStatus } from "../../domain/concession-termination-info-status";
import { signedConcessionTerminationInfoMaxSizeBytes } from "../../domain/signed-concession-termination-info-document";
import {
    createOpenConcessionForTerminationInfo,
    createReadyForSignTerminationInfo,
    createTerminationInfo,
    uploadSignedDocument,
} from "./concession-termination-info-initial-data-factory";
import { concessionTerminationInfoTestingRepository } from "./concession-termination-info-testing-repository";

const errors = str.concessions.errors;

describe("generateConcessionTerminationInfoDocumentAction", () => {
    describe("success", () => {
        it("archives the previous version and keeps a single active one", async () => {
            // Arrange
            const { terminationInfoId } =
                await createReadyForSignTerminationInfo();

            // Act
            const result =
                await generateConcessionTerminationInfoDocumentAction({
                    terminationInfoId,
                });

            // Assert
            expectSuccessResult(result);
            const documents =
                await concessionTerminationInfoTestingRepository.findDocumentsByTerminationInfoId(
                    terminationInfoId,
                );
            expect(documents.map((document) => document.status)).toEqual([
                ConcessionTerminationInfoDocumentStatus.Archived,
                ConcessionTerminationInfoDocumentStatus.Active,
            ]);
            expect(documents[1]?.documentId).toBe(result.value.documentId);
            const storedDocument =
                await concessionTerminationInfoTestingRepository.findDocumentById(
                    result.value.documentId,
                );
            expect(storedDocument).toMatchObject({
                scopeId: terminationInfoId,
                contentType: "application/pdf",
                name: "Информация за прекратяване на концесионен договор.pdf",
            });
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                );
            expect(row?.status).toBe(
                ConcessionTerminationInfoStatus.ReadyForSign,
            );
            expect(
                await concessionTerminationInfoTestingRepository.findApplicationLogOperationTypes(
                    terminationInfoId,
                ),
            ).toEqual([
                applicationLogOperationType.createConcessionTerminationInfo,
                applicationLogOperationType.generateConcessionTerminationInfoDocument,
                applicationLogOperationType.generateConcessionTerminationInfoDocument,
            ]);
        });
    });

    describe("failure", () => {
        it("refuses a draft", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo();
            const terminationInfoId = await createTerminationInfo(concessionId);

            // Act
            const result =
                await generateConcessionTerminationInfoDocumentAction({
                    terminationInfoId,
                });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoNotReadyForDownload,
            );
            expect(
                await concessionTerminationInfoTestingRepository.findDocumentIdsByScopeId(
                    terminationInfoId,
                ),
            ).toEqual([]);
        });
    });
});

describe("attachConcessionTerminationInfoSignedDocumentAction", () => {
    describe("success", () => {
        it("attaches the signed file", async () => {
            // Arrange
            const { terminationInfoId } =
                await createReadyForSignTerminationInfo();
            const signedDocumentId = await uploadSignedDocument({
                scopeId: terminationInfoId,
            });

            // Act
            const result =
                await attachConcessionTerminationInfoSignedDocumentAction({
                    terminationInfoId,
                    signedDocumentId,
                });

            // Assert
            expectSuccessResult(result);
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                );
            expect(row).toMatchObject({
                status: ConcessionTerminationInfoStatus.Signed,
                signedDocumentId,
            });
        });

        it("replaces the signed file and deletes the old one", async () => {
            // Arrange
            const { terminationInfoId } =
                await createReadyForSignTerminationInfo();
            const replacedDocumentId = await uploadSignedDocument({
                scopeId: terminationInfoId,
            });
            expectSuccessResult(
                await attachConcessionTerminationInfoSignedDocumentAction({
                    terminationInfoId,
                    signedDocumentId: replacedDocumentId,
                }),
            );
            const signedDocumentId = await uploadSignedDocument({
                scopeId: terminationInfoId,
            });

            // Act
            const result =
                await attachConcessionTerminationInfoSignedDocumentAction({
                    terminationInfoId,
                    signedDocumentId,
                });

            // Assert
            expectSuccessResult(result);
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                );
            expect(row?.signedDocumentId).toBe(signedDocumentId);
            expect(
                await concessionTerminationInfoTestingRepository.findDocumentById(
                    replacedDocumentId,
                ),
            ).toBeNull();
        });
    });

    describe("failure", () => {
        it("refuses a file scoped to something else", async () => {
            // Arrange
            const { terminationInfoId } =
                await createReadyForSignTerminationInfo();
            const signedDocumentId = await uploadSignedDocument({
                scopeId: createUuid(),
            });

            // Act
            const result =
                await attachConcessionTerminationInfoSignedDocumentAction({
                    terminationInfoId,
                    signedDocumentId,
                });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.core.documents.invalid,
            );
        });

        it("refuses a file of a type other than PDF, DOC or DOCX", async () => {
            // Arrange
            const { terminationInfoId } =
                await createReadyForSignTerminationInfo();
            const signedDocumentId = await uploadSignedDocument({
                scopeId: terminationInfoId,
                contentType: "image/png",
            });

            // Act
            const result =
                await attachConcessionTerminationInfoSignedDocumentAction({
                    terminationInfoId,
                    signedDocumentId,
                });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.signedTerminationInfoFileInvalidType,
            );
        });

        it("refuses a file over 20 MB", async () => {
            // Arrange
            const { terminationInfoId } =
                await createReadyForSignTerminationInfo();
            const signedDocumentId = await uploadSignedDocument({
                scopeId: terminationInfoId,
                sizeBytes: signedConcessionTerminationInfoMaxSizeBytes + 1,
            });

            // Act
            const result =
                await attachConcessionTerminationInfoSignedDocumentAction({
                    terminationInfoId,
                    signedDocumentId,
                });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.signedTerminationInfoFileTooLarge,
            );
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                );
            expect(row?.status).toBe(
                ConcessionTerminationInfoStatus.ReadyForSign,
            );
        });
    });
});

describe("removeConcessionTerminationInfoSignedDocumentAction", () => {
    describe("success", () => {
        it("detaches and deletes the signed file", async () => {
            // Arrange
            const { terminationInfoId } =
                await createReadyForSignTerminationInfo();
            const signedDocumentId = await uploadSignedDocument({
                scopeId: terminationInfoId,
            });
            expectSuccessResult(
                await attachConcessionTerminationInfoSignedDocumentAction({
                    terminationInfoId,
                    signedDocumentId,
                }),
            );

            // Act
            const result =
                await removeConcessionTerminationInfoSignedDocumentAction({
                    terminationInfoId,
                });

            // Assert
            expectSuccessResult(result);
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                );
            expect(row).toMatchObject({
                status: ConcessionTerminationInfoStatus.ReadyForSign,
                signedDocumentId: null,
            });
            expect(
                await concessionTerminationInfoTestingRepository.findDocumentById(
                    signedDocumentId,
                ),
            ).toBeNull();
        });
    });
});

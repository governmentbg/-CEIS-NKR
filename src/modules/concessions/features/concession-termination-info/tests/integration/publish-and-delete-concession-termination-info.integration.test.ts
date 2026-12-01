import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { attachConcessionTerminationInfoSignedDocumentAction } from "../../application/attach-concession-termination-info-signed-document/attach-concession-termination-info-signed-document.action";
import { deleteConcessionTerminationInfoAction } from "../../application/delete-concession-termination-info/delete-concession-termination-info.action";
import { publishConcessionTerminationInfoAction } from "../../application/publish-concession-termination-info/publish-concession-termination-info.action";
import { ConcessionTerminationInfoStatus } from "../../domain/concession-termination-info-status";
import {
    createReadyForSignTerminationInfo,
    uploadSignedDocument,
} from "./concession-termination-info-initial-data-factory";
import { concessionTerminationInfoTestingRepository } from "./concession-termination-info-testing-repository";

const errors = str.concessions.errors;

async function createSignedTerminationInfo(): Promise<{
    readonly terminationInfoId: string;
    readonly signedDocumentId: string;
}> {
    const { terminationInfoId } = await createReadyForSignTerminationInfo();
    const signedDocumentId = await uploadSignedDocument({
        scopeId: terminationInfoId,
    });
    expectSuccessResult(
        await attachConcessionTerminationInfoSignedDocumentAction({
            terminationInfoId,
            signedDocumentId,
        }),
    );

    return { terminationInfoId, signedDocumentId };
}

describe("publishConcessionTerminationInfoAction", () => {
    const now = new Date("2026-09-01T09:30:00.000Z");

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(now);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("success", () => {
        it("publishes a signed record", async () => {
            // Arrange
            const { terminationInfoId, signedDocumentId } =
                await createSignedTerminationInfo();

            // Act
            const result = await publishConcessionTerminationInfoAction({
                terminationInfoId,
            });

            // Assert
            expectSuccessResult(result);
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                );
            expect(row).toMatchObject({
                status: ConcessionTerminationInfoStatus.Published,
                publishedAt: now,
                signedDocumentId,
            });
        });
    });

    describe("failure", () => {
        it("refuses a record without a signed file", async () => {
            // Arrange
            const { terminationInfoId } =
                await createReadyForSignTerminationInfo();

            // Act
            const result = await publishConcessionTerminationInfoAction({
                terminationInfoId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoNotSigned,
            );
        });
    });
});

describe("deleteConcessionTerminationInfoAction", () => {
    describe("success", () => {
        it("removes the record, its versions and every scoped document", async () => {
            // Arrange
            const { terminationInfoId } = await createSignedTerminationInfo();
            await uploadSignedDocument({ scopeId: terminationInfoId });

            // Act
            const result = await deleteConcessionTerminationInfoAction({
                terminationInfoId,
            });

            // Assert
            expectSuccessResult(result);
            expect(
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                ),
            ).toBeNull();
            expect(
                await concessionTerminationInfoTestingRepository.findDocumentsByTerminationInfoId(
                    terminationInfoId,
                ),
            ).toEqual([]);
            expect(
                await concessionTerminationInfoTestingRepository.findDocumentIdsByScopeId(
                    terminationInfoId,
                ),
            ).toEqual([]);
        });
    });

    describe("failure", () => {
        it("refuses a published record", async () => {
            // Arrange
            const { terminationInfoId } = await createSignedTerminationInfo();
            expectSuccessResult(
                await publishConcessionTerminationInfoAction({
                    terminationInfoId,
                }),
            );

            // Act
            const result = await deleteConcessionTerminationInfoAction({
                terminationInfoId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoNotDeletable,
            );
            expect(
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                ),
            ).not.toBeNull();
        });
    });
});

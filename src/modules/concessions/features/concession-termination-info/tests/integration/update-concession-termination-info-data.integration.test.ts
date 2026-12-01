import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { answerKey } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { isoDate } from "@/tests/integration/publication-form-answers";

import { attachConcessionTerminationInfoSignedDocumentAction } from "../../application/attach-concession-termination-info-signed-document/attach-concession-termination-info-signed-document.action";
import { updateConcessionTerminationInfoDataAction } from "../../application/update-concession-termination-info-data/update-concession-termination-info-data.action";
import { ConcessionTerminationInfoStatus } from "../../domain/concession-termination-info-status";
import { ConcessionTerminationLegalBasis } from "../../domain/concession-termination-legal-basis";
import { concessionTerminationInfoRepository } from "../../infrastructure/concession-termination-info-repository";
import {
    attachPublishedZpbForm,
    buildZpbFormInput,
    buildZuchkFormInput,
    createOpenConcessionForTerminationInfo,
    createReadyForSignTerminationInfo,
    createTerminationInfo,
    uploadSignedDocument,
} from "./concession-termination-info-initial-data-factory";
import { concessionTerminationInfoTestingRepository } from "./concession-termination-info-testing-repository";

describe("updateConcessionTerminationInfoDataAction", () => {
    describe("success", () => {
        it("stores the ЗПБ data and round-trips it through the repository", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(ConcessionLaw.Zpb);
            const terminationInfoId = await createTerminationInfo(concessionId);
            const input = buildZpbFormInput(terminationInfoId);

            // Act
            const result =
                await updateConcessionTerminationInfoDataAction(input);

            // Assert
            expectSuccessResult(result);
            const terminationInfo =
                await concessionTerminationInfoRepository.findById(
                    terminationInfoId,
                );
            expect(terminationInfo?.status).toBe(
                ConcessionTerminationInfoStatus.ReadyForDownload,
            );
            expect(terminationInfo?.depositName).toBe(input.depositName);
            expect(terminationInfo?.depositSections).toBe(
                input.depositSections,
            );
            expect(terminationInfo?.resourceType).toBe(input.resourceType);
            expect(terminationInfo?.terminationDate).toEqual(
                input.terminationDate,
            );
            expect(terminationInfo?.legalBasis).toBe(input.legalBasis);
            expect(terminationInfo?.actName).toBe(input.actName);
            expect(terminationInfo?.actNumber).toBe(input.actNumber);
            expect(terminationInfo?.actDate).toEqual(input.actDate);
            expect(terminationInfo?.objectAcceptanceDate).toEqual(
                input.objectAcceptanceDate,
            );
            expect(terminationInfo?.handoverProtocolNumber).toBe(
                input.handoverProtocolNumber,
            );
            expect(terminationInfo?.handoverProtocolDate).toEqual(
                input.handoverProtocolDate,
            );
            expect(terminationInfo?.signatoryName).toBe(input.signatoryName);
        });

        it("stores the ЗУЧК data, validated against the ЗУЧК schema", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(
                    ConcessionLaw.Zuchk,
                );
            const terminationInfoId = await createTerminationInfo(concessionId);
            const input = buildZuchkFormInput(terminationInfoId);

            // Act
            const result =
                await updateConcessionTerminationInfoDataAction(input);

            // Assert
            expectSuccessResult(result);
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                );
            expect(row).toMatchObject({
                status: ConcessionTerminationInfoStatus.ReadyForDownload,
                legalBasis: input.legalBasis,
                breachingParty: input.breachingParty,
                actName: null,
            });
        });
    });

    describe("failure", () => {
        it("refuses an edit while a signed file is attached", async () => {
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
            const result = await updateConcessionTerminationInfoDataAction(
                buildZpbFormInput(terminationInfoId, {
                    actNumber: "РД-16-999",
                }),
            );

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors
                    .concessionTerminationInfoSignedDocumentAttached,
            );
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                );
            expect(row).toMatchObject({
                status: ConcessionTerminationInfoStatus.Signed,
                actNumber: buildZpbFormInput(terminationInfoId).actNumber,
                signedDocumentId,
            });
            expect(
                await concessionTerminationInfoTestingRepository.findDocumentById(
                    signedDocumentId,
                ),
            ).not.toBeNull();
        });
        // The signing date is the one the published Формуляр states, since a
        // special-law register does not hold it.
        it("refuses a termination date before the published Формуляр says the contract was signed", async () => {
            // Arrange
            const contractSignedOn = new Date("2026-03-10T00:00:00.000Z");
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(ConcessionLaw.Zpb);
            await attachPublishedZpbForm({
                concessionId,
                values: {
                    [answerKey("concessionContractInfo.signingDate")]:
                        isoDate(contractSignedOn),
                },
            });
            const terminationInfoId = await createTerminationInfo(concessionId);
            const terminationDate = new Date(
                contractSignedOn.getTime() - 24 * 60 * 60 * 1000,
            );

            // Act
            const result = await updateConcessionTerminationInfoDataAction(
                buildZpbFormInput(terminationInfoId, { terminationDate }),
            );

            // Assert
            expectFailureResult(result);
            expect(result.error.issues?.map((issue) => issue.path)).toEqual([
                ["terminationDate"],
            ]);
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                );
            expect(row?.status).toBe(ConcessionTerminationInfoStatus.Draft);
        });

        it("refuses a ground of the other law", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(
                    ConcessionLaw.Zuchk,
                );
            const terminationInfoId = await createTerminationInfo(concessionId);

            // Act
            const result = await updateConcessionTerminationInfoDataAction(
                buildZuchkFormInput(terminationInfoId, {
                    legalBasis:
                        ConcessionTerminationLegalBasis.MiningNotStarted,
                }),
            );

            // Assert
            expectFailureResult(result);
            expect(result.error.issues?.map((issue) => issue.path)).toEqual([
                ["legalBasis"],
            ]);
            expect(result.error.messageKeyword).toBe(
                str.core.validation.invalid,
            );
        });
    });
});

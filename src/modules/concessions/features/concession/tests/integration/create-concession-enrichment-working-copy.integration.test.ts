import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { applicationLogOperationType } from "@/building-blocks/application-log";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createOfficerWithMigratedOpenConcession,
    createSpecialLawConcession,
    forceOpenConcession,
    specialLawConcessionCoordinates,
} from "../../../../tests/integration/concession-initial-data-factory";
import {
    capturedPublishedEvent,
    loadRequiredConcession,
    openZpbLot,
    processScheduledSubmission,
} from "../../../../tests/integration/zpb-lot-factory";
import { PublicationFormPublishedApplyConcessionAmendment } from "../../../concession-publication/application/domain-event-handlers/publication-form-published-apply-concession-amendment";
import { PublicationFormPublishedOpenConcession } from "../../../concession-publication/application/domain-event-handlers/publication-form-published-open-concession";
import { PublicationFormStatusChangedSyncConcessionPublication } from "../../../concession-publication/application/domain-event-handlers/publication-form-status-changed-sync-concession-publication";
import { validateConcessionPublicationDraftAction } from "../../../concession-publication/application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import { ConcessionPublicationFormKey } from "../../../concession-publication/domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../../concession-publication/domain/concession-publication-kind";
import { concessionPublicationTestingRepository } from "../../../concession-publication/tests/integration/concession-publication-testing-repository";
import { createConcessionEnrichmentWorkingCopy } from "../../application/create-concession-enrichment-working-copy/create-concession-enrichment-working-copy";
import { discardConcessionAmendmentAction } from "../../application/discard-concession-amendment/discard-concession-amendment.action";
import { publishConcessionAmendment } from "../../application/publish-concession-amendment/publish-concession-amendment";
import { updateSpecialLawConcessionBasicDataAction } from "../../application/update-special-law-concession-basic-data/update-special-law-concession-basic-data.action";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";
import { concessionTestingRepository } from "./concession-testing-repository";

const noticeAuthorEmail = "enrichment.author@example.com";
const migratedAnswerKey = "concessionIsMigrated#0";

// A ЗПБ lot opened through the real Формуляр flow, then marked as the legacy
// migration leaves it: open, migrated and awaiting enrichment.
async function openMigratedZpbLot(label: string) {
    const opened = await openZpbLot(label);
    await concessionTestingRepository.stampMigrated(opened.concessionId);

    return opened;
}

async function findWorkingCopyNotice(amendmentId: string) {
    const [notice] =
        await concessionPublicationTestingRepository.findAllByConcessionId(
            amendmentId,
        );
    if (!notice) {
        throw new Error(
            `Expected working copy ${amendmentId} to own a notice.`,
        );
    }

    return notice;
}

describe("createConcessionEnrichmentWorkingCopy", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("creates the working copy with a corrigendum of the migrated Формуляр and leaves the original blocked", async () => {
            // Arrange
            const opened = await openMigratedZpbLot("EnrichmentCopyCreate");

            // Act
            const result = await createConcessionEnrichmentWorkingCopy(
                opened.concessionId,
            );

            // Assert
            expectSuccessResult(result);
            const { amendmentId } = result.value;
            const workingCopy = await loadRequiredConcession(amendmentId);
            expect(workingCopy.amendmentOfConcessionId).toBe(
                opened.concessionId,
            );
            expect(workingCopy.status).toBe(ConcessionStatus.Draft);
            expect(workingCopy.isMigrated).toBe(true);
            const notice = await findWorkingCopyNotice(amendmentId);
            expect(notice.kind).toBe(ConcessionPublicationKind.AmendmentNotice);
            expect(notice.formKey).toBe(
                ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
            );
            expect(notice.correctsPublicationId).toBe(
                opened.concessionPublicationId,
            );
            const form =
                await concessionPublicationTestingRepository.findFormAnswersById(
                    notice.publicationFormId,
                );
            const answers = form?.answers as
                | { readonly values: Record<string, unknown> }
                | undefined;
            expect(answers?.values[migratedAnswerKey]).toBe("yes");
            const original = await loadRequiredConcession(opened.concessionId);
            expect(original.isAwaitingEnrichment).toBe(true);
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.createConcessionEnrichmentWorkingCopy,
                        contextKey: "amendmentId",
                        contextValue: amendmentId,
                    },
                );
            expect(logEntry?.context).toEqual({
                concessionId: opened.concessionId,
                amendmentId,
            });
        });
    });

    describe("failure", () => {
        it("refuses a second working copy of the same concession", async () => {
            // Arrange
            const opened = await openMigratedZpbLot("EnrichmentCopyTwice");
            const first = await createConcessionEnrichmentWorkingCopy(
                opened.concessionId,
            );
            expectSuccessResult(first);

            // Act
            const result = await createConcessionEnrichmentWorkingCopy(
                opened.concessionId,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.amendmentAlreadyExists,
            );
            const workingCopy =
                await concessionRepository.findAmendmentByOriginalId(
                    opened.concessionId,
                );
            expect(workingCopy?.id).toBe(first.value.amendmentId);
        });

        it("leaves no working copy behind when the concession has no published Формуляр", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("EnrichmentNoForm Municipality"),
                concedentName: uniqueName("EnrichmentNoForm Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zpb,
                concessionName: uniqueName("Концесия за добив"),
            });
            await completeSpecialLawConcessionData({ concessionId });
            await forceOpenConcession({ concessionId });
            await concessionTestingRepository.stampMigrated(concessionId);

            // Act
            const result =
                await createConcessionEnrichmentWorkingCopy(concessionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.corrigendumRequiresPublishedNotice,
            );
            expect(
                await concessionRepository.findAmendmentByOriginalId(
                    concessionId,
                ),
            ).toBeNull();
        });

        it("refuses a migrated ЗУЧК concession, which keeps the reduced enrichment", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenConcession();

            // Act
            const result =
                await createConcessionEnrichmentWorkingCopy(concessionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.workingCopyNotAvailable,
            );
            expect(
                await concessionRepository.findAmendmentByOriginalId(
                    concessionId,
                ),
            ).toBeNull();
        });
    });
});

describe("discardConcessionAmendmentAction on the enrichment working copy", {
    timeout: 240_000,
}, () => {
    describe("failure", () => {
        it("refuses to discard the working copy", async () => {
            // Arrange
            const opened = await openMigratedZpbLot("EnrichmentCopyDiscard");
            const created = await createConcessionEnrichmentWorkingCopy(
                opened.concessionId,
            );
            expectSuccessResult(created);
            const { amendmentId } = created.value;

            // Act
            const result = await discardConcessionAmendmentAction({
                amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.workingCopyNotDiscardable,
            );
            expect(
                await concessionRepository.findById(amendmentId),
            ).not.toBeNull();
        });
    });
});

describe("publishConcessionAmendment of the enrichment working copy", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("finalises without any document, merges the working copy back and enriches the original", async () => {
            // Arrange
            const opened = await openMigratedZpbLot("EnrichmentCopyFinalise");
            const lotId = (await loadRequiredConcession(opened.concessionId))
                .publicationNumber;
            const created = await createConcessionEnrichmentWorkingCopy(
                opened.concessionId,
            );
            expectSuccessResult(created);
            const { amendmentId } = created.value;
            const concessionName = uniqueName("Обогатена концесия за добив");
            expectSuccessResult(
                await updateSpecialLawConcessionBasicDataAction({
                    concessionId: amendmentId,
                    concessionName,
                    concedentName: "Кмет на община Тестово",
                    ...specialLawConcessionCoordinates,
                }),
            );
            const notice = await findWorkingCopyNotice(amendmentId);
            expectSuccessResult(
                await validateConcessionPublicationDraftAction({
                    concessionPublicationId: notice.id,
                }),
            );

            // Act
            const publishResult = await publishConcessionAmendment({
                concession: await loadRequiredConcession(amendmentId),
                noticeAuthorEmail,
            });
            expectSuccessResult(publishResult);
            expect(publishResult.value.outcome).toBe("submitted");
            await processScheduledSubmission(notice.publicationFormId);
            const publishedEvent = capturedPublishedEvent(
                notice.publicationFormId,
            );
            await PublicationFormStatusChangedSyncConcessionPublication.handle(
                publishedEvent,
            );
            await PublicationFormPublishedOpenConcession.handle(publishedEvent);
            await PublicationFormPublishedApplyConcessionAmendment.handle(
                publishedEvent,
            );

            // Assert
            const enriched = await loadRequiredConcession(opened.concessionId);
            expect(enriched.concessionName).toBe(concessionName);
            expect(enriched.publicationNumber).toBe(lotId);
            expect(enriched.status).toBe(ConcessionStatus.Open);
            expect(enriched.basicDataEnrichedAt).not.toBeNull();
            expect(enriched.isAwaitingEnrichment).toBe(false);
            expect(await concessionRepository.findById(amendmentId)).toBeNull();
            const movedNotices =
                await concessionPublicationTestingRepository.findAllByConcessionId(
                    opened.concessionId,
                );
            expect(movedNotices.map((row) => row.id)).toContain(notice.id);
        });
    });
});

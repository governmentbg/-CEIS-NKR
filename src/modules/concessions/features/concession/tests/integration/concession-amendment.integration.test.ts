import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    createConcedent,
    createPublicImageDocument,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    attachConcessionAmendmentNotice,
    attachConcessionDocument,
    attachConcessionPublication,
    attachRequiredConcessionDocuments,
    buildConcessionBasicDataInput,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createProcedureBornConcession,
    createSpecialLawConcession,
    forceOpenConcession,
    markConcessionPublicationPublished,
} from "../../../../tests/integration/concession-initial-data-factory";
import { updateConcessionDocumentStatusAction } from "../../../concession-documents";
import { createConcessionDocumentAction } from "../../../concession-documents/application/create-concession-document/create-concession-document.action";
import { updateConcessionDocumentCurrentVersionAction } from "../../../concession-documents/application/update-concession-document-current-version/update-concession-document-current-version.action";
import { ConcessionDocumentStatus } from "../../../concession-documents/domain/concession-document-status";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { concessionDocumentTestingRepository } from "../../../concession-documents/tests/integration/concession-document-testing-repository";
import { createConcessionAmendmentNotice } from "../../../concession-publication/application/create-concession-amendment-notice/create-concession-amendment-notice";
import { ConcessionPublicationFormKey } from "../../../concession-publication/domain/concession-publication-form-key";
import { concessionPublicationReadOnlyRepository } from "../../../concession-publication/infrastructure/concession-publication-read-only-repository";
import { applyConcessionAmendment } from "../../application/apply-concession-amendment/apply-concession-amendment";
import { createConcessionAmendmentUseCase } from "../../application/create-concession-amendment/create-concession-amendment";
import { createConcessionAmendmentAction } from "../../application/create-concession-amendment/create-concession-amendment.action";
import { discardConcessionAmendmentAction } from "../../application/discard-concession-amendment/discard-concession-amendment.action";
import { getConcessionAmendmentView } from "../../application/get-concession-amendment-view/get-concession-amendment-view";
import { publishConcessionAmendment } from "../../application/publish-concession-amendment/publish-concession-amendment";
import { validateConcessionAmendmentForPublishing } from "../../application/publish-concession-amendment/validate-concession-amendment-for-publishing/validate-concession-amendment-for-publishing";
import { terminateConcession } from "../../application/terminate-concession/terminate-concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import { concessionRepository } from "../../infrastructure/concession-repository";
import { concessionTestingRepository } from "./concession-testing-repository";

const noticeAuthorEmail = "notice.author@example.com";

// A special-law concession in force with the contract its law requires, which is
// the state an amendment starts from.
async function createConcessionInForce(): Promise<{
    readonly organizationId: string;
    readonly concessionId: string;
}> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Amendment Municipality"),
        concedentName: uniqueName("Amendment Concedent"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        concessionName: uniqueName("Концесия за морски плаж"),
    });
    await completeSpecialLawConcessionData({ concessionId });
    await attachRequiredConcessionDocuments({
        concessionId,
        law: ConcessionLaw.Zuchk,
    });
    await forceOpenConcession({ concessionId });

    return { organizationId, concessionId };
}

async function createJointConcessionInForce(): Promise<{
    readonly concessionId: string;
    readonly jointConcedentOrganizationIds: readonly string[];
}> {
    const firstPartner = await createConcedent({
        organizationName: uniqueName("Joint Amendment First Org"),
        concedentName: uniqueName("Joint Amendment First Concedent"),
    });
    const secondPartner = await createConcedent({
        organizationName: uniqueName("Joint Amendment Second Org"),
        concedentName: uniqueName("Joint Amendment Second Concedent"),
    });
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Joint Amendment Municipality"),
        concedentName: uniqueName("Joint Amendment Concedent"),
    });
    const jointConcedentOrganizationIds = [
        firstPartner.organizationId,
        secondPartner.organizationId,
    ];
    const { concessionId } = await createProcedureBornConcession({
        concedentOrganizationId: organizationId,
        isAboveEuropeanThreshold: false,
        concessionName: uniqueName("Съвместна концесия"),
        jointConcedents: jointConcedentOrganizationIds.map(
            (jointOrganizationId, index) => ({
                organizationId: jointOrganizationId,
                concedentName: `Министър на партньор ${index + 1}`,
            }),
        ),
    });
    await forceOpenConcession({ concessionId });

    return { concessionId, jointConcedentOrganizationIds };
}

async function createAmendment(concessionId: string): Promise<string> {
    const result = await createConcessionAmendmentAction({ concessionId });
    expectSuccessResult(result);

    return result.value.amendmentId;
}

// Runs a first amendment carrying its споразумение and решение through
// apply-back, so the original holds a previous amendment's acts — the state a
// second amendment starts from.
async function applyFirstAmendmentWithActs(
    concessionId: string,
): Promise<void> {
    const firstAmendmentId = await createAmendment(concessionId);
    await attachConcessionDocument({
        concessionId: firstAmendmentId,
        type: ConcessionDocumentType.AmendmentAgreement,
    });
    await attachConcessionDocument({
        concessionId: firstAmendmentId,
        type: ConcessionDocumentType.AmendmentDecision,
    });
    expectSuccessResult(await applyConcessionAmendment(firstAmendmentId));
}

function findContract<TDocument extends { readonly type: string }>(
    documents: readonly TDocument[],
): TDocument | undefined {
    return documents.find(
        (document) => document.type === ConcessionDocumentType.ContractOriginal,
    );
}

async function loadRequiredConcession(concessionId: string) {
    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}

describe("createConcessionAmendmentAction", () => {
    describe("success", () => {
        it("copies the original's active documents onto the amendment with their back-references", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const originalDocuments =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            const originalContract = findContract(originalDocuments);

            // Act
            const amendmentId = await createAmendment(concessionId);

            // Assert
            const copies =
                await concessionDocumentTestingRepository.findByConcessionId(
                    amendmentId,
                );
            expect(copies.map((document) => document.type).sort()).toEqual(
                originalDocuments.map((document) => document.type).sort(),
            );
            const contractCopy = findContract(copies);
            expect(contractCopy?.sourceConcessionDocumentId).toBe(
                originalContract?.id,
            );
            const originalEntries =
                await concessionDocumentTestingRepository.findEntriesByConcessionDocumentId(
                    originalContract?.id ?? "",
                );
            const copiedEntries =
                await concessionDocumentTestingRepository.findEntriesByConcessionDocumentId(
                    contractCopy?.id ?? "",
                );
            expect(copiedEntries).toHaveLength(1);
            expect(copiedEntries[0]?.sourceConcessionDocumentEntryId).toBe(
                originalEntries[0]?.id,
            );
            // The blob is shared, not duplicated.
            expect(copiedEntries[0]?.documentId).toBe(
                originalEntries[0]?.documentId,
            );
        });

        it("carries the original's identity onto the amendment while leaving its procedure behind", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Procedure Born Municipality"),
                concedentName: uniqueName("Procedure Born Concedent"),
            });
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                isAboveEuropeanThreshold: true,
                concessionName: uniqueName("Концесия от процедура"),
            });
            await forceOpenConcession({ concessionId });
            const original = await loadRequiredConcession(concessionId);

            // Act
            const amendmentId = await createAmendment(concessionId);

            // Assert
            const amendment = await loadRequiredConcession(amendmentId);
            expect(amendment.status).toBe(ConcessionStatus.Draft);
            expect(amendment.amendmentOfConcessionId).toBe(concessionId);
            expect(amendment.law).toBe(ConcessionLaw.Zk);
            expect(amendment.isZkConcession).toBe(true);
            expect(amendment.isAboveEuropeanThreshold).toBe(true);
            expect(amendment.publicationNumber).toBe(
                original.publicationNumber,
            );
            expect(amendment.procedureId).toBeNull();
        });

        it("reports the amendment on both sides of the relation", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();

            // Act
            const amendmentId = await createAmendment(concessionId);

            // Assert
            const originalView = await getConcessionAmendmentView(concessionId);
            const amendmentView = await getConcessionAmendmentView(amendmentId);
            expect(originalView).toEqual({
                kind: "original",
                concessionId,
                existingAmendmentId: amendmentId,
                existingAmendmentIsPendingPublication: false,
                canCreate: false,
            });
            expect(amendmentView.kind).toBe("amendment");
        });
    });

    describe("failure", () => {
        it("refuses a second amendment while the first is unapplied", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await createAmendment(concessionId);

            // Act
            const result = await createConcessionAmendmentAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("refuses a concession that is not in force", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Draft Municipality"),
                concedentName: uniqueName("Draft Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Концесия чернова"),
            });

            // Act
            const result = await createConcessionAmendmentAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        // The row lock the insert takes, exercised directly: a termination that
        // commits between the caller's read and the insert is the change it exists
        // to catch, and it can only be observed by moving the row in between.
        it("refuses the insert when the original was terminated under it", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const original = await loadRequiredConcession(concessionId);
            await prisma.concession.update({
                where: { id: concessionId },
                data: {
                    status: ConcessionStatus.Terminated,
                    terminatedOn: new Date("2026-09-30T00:00:00.000Z"),
                },
            });

            // Act
            const result = await createConcessionAmendmentUseCase(original);

            // Assert — the terminated entry is left without an amendment.
            expectFailureResult(result, { kind: failureKind.state });
            const amendment =
                await concessionRepository.findAmendmentByOriginalId(
                    concessionId,
                );
            expect(amendment).toBeNull();
        });
    });
});

describe("the original while an amendment exists", () => {
    describe("failure", () => {
        it("refuses a document edit, freezing what the amendment will merge back", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const originalDocuments =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            await createAmendment(concessionId);

            // Act
            const result = await updateConcessionDocumentStatusAction({
                concessionDocumentId: originalDocuments[0]?.id ?? "",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("refuses a termination, which would leave the amendment applying onto a dead entry", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.TerminationAct,
            });
            await createAmendment(concessionId);

            // Act
            const result = await terminateConcession(concessionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const concession = await loadRequiredConcession(concessionId);
            expect(concession.status).toBe(ConcessionStatus.Open);
        });
    });
});

describe("validateConcessionAmendmentForPublishing", () => {
    describe("success", () => {
        it("reports the missing споразумение as an incomplete document gate", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            await attachConcessionAmendmentNotice({
                concessionId: amendmentId,
            });
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const validation =
                await validateConcessionAmendmentForPublishing(amendment);

            // Assert
            expect(validation.isValid).toBe(false);
            expectFailureResult(validation.documents, {
                kind: failureKind.validation,
            });
            expect(
                validation.documents.isSuccess
                    ? []
                    : (validation.documents.error.issues ?? []),
            ).toHaveLength(1);
        });

        it("opens the document gate once the споразумение is attached, without a решение", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            await attachConcessionDocument({
                concessionId: amendmentId,
                type: ConcessionDocumentType.AmendmentAgreement,
            });
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const validation =
                await validateConcessionAmendmentForPublishing(amendment);

            // Assert
            expectSuccessResult(validation.documents);
        });

        it("keeps the document gate closed when the required acts are only copies from a previous amendment", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await applyFirstAmendmentWithActs(concessionId);
            const secondAmendmentId = await createAmendment(concessionId);
            const secondAmendment =
                await loadRequiredConcession(secondAmendmentId);

            // Act
            const validation =
                await validateConcessionAmendmentForPublishing(secondAmendment);

            // Assert — the inherited copies of the first amendment's acts do
            // not satisfy the second amendment's gate.
            expect(validation.isValid).toBe(false);
            expectFailureResult(validation.documents, {
                kind: failureKind.validation,
            });
            expect(
                validation.documents.isSuccess
                    ? []
                    : (validation.documents.error.issues ?? []),
            ).toHaveLength(1);
        });

        it("opens the document gate once the second amendment attaches a споразумение of its own", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await applyFirstAmendmentWithActs(concessionId);
            const secondAmendmentId = await createAmendment(concessionId);
            await attachConcessionDocument({
                concessionId: secondAmendmentId,
                type: ConcessionDocumentType.AmendmentAgreement,
            });
            const secondAmendment =
                await loadRequiredConcession(secondAmendmentId);

            // Act
            const validation =
                await validateConcessionAmendmentForPublishing(secondAmendment);

            // Assert
            expectSuccessResult(validation.documents);
        });
    });
});

describe("publishConcessionAmendment", () => {
    describe("success", () => {
        it("reports an amendment whose notice is not ready as not ready to publish", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const result = await publishConcessionAmendment({
                concession: amendment,
                noticeAuthorEmail,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe("notReadyToPublish");
            const stillDraft = await loadRequiredConcession(amendmentId);
            expect(stillDraft.status).toBe(ConcessionStatus.Draft);
        });
    });

    describe("failure", () => {
        it("refuses a concession that is not an amendment", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const concession = await loadRequiredConcession(concessionId);

            // Act
            const result = await publishConcessionAmendment({
                concession,
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("refuses an amendment whose original has been terminated", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            await prisma.concession.update({
                where: { id: concessionId },
                data: {
                    status: ConcessionStatus.Terminated,
                    terminatedOn: new Date("2026-09-30T00:00:00.000Z"),
                },
            });
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const result = await publishConcessionAmendment({
                concession: amendment,
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("createConcessionAmendmentNotice", () => {
    describe("success", () => {
        // A ЗУЧК amendment routes to the single Bulgarian amendment notice, which
        // serves all three national cases; the notice itself and its change table
        // have their own suite.
        it("mints the notice of a ЗУЧК amendment on the national form", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            const amendment = await loadRequiredConcession(amendmentId);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment,
            });

            // Assert
            expectSuccessResult(result);
            const link = await prisma.concessionPublication.findUniqueOrThrow({
                where: { id: result.value.concessionPublicationId },
                select: { formKey: true, concessionId: true },
            });
            expect(link.formKey).toBe(
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
            );
            expect(link.concessionId).toBe(amendmentId);
        });
    });

    describe("failure", () => {
        it("refuses a concession that is not an amendment", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const concession = await loadRequiredConcession(concessionId);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("applyConcessionAmendment", () => {
    describe("success", () => {
        // A special-law register holds only the name and the point on the map;
        // everything else changes in the amendment notice, so a value left in a
        // hidden column of the amendment must not reach the original
        // (docs/adr/0037-special-law-concession-basic-data-reduction.md).
        it("merges the edited name, concedent name and point on the map, moves the notice, merges the documents and deletes the amendment", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const original = await loadRequiredConcession(concessionId);
            const publicationNumberBeforeApply = original.publicationNumber;
            const originalDocuments =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            const originalContractId =
                findContract(originalDocuments)?.id ?? "";
            const amendmentId = await createAmendment(concessionId);

            const amendedName = uniqueName("Изменена концесия за морски плаж");
            const amendedConcedentName = uniqueName("Кмет на община Несебър");
            const amendedGeoLat = 43.2;
            const amendedGeoLng = 27.91;
            const amendment = await loadRequiredConcession(amendmentId);
            expectSuccessResult(
                amendment.updateSpecialLawBasicData({
                    concessionName: amendedName,
                    concedentName: amendedConcedentName,
                    geoLat: amendedGeoLat,
                    geoLng: amendedGeoLng,
                }),
            );
            await concessionRepository.update(amendment);
            await prisma.concession.update({
                where: { id: amendmentId },
                data: {
                    concessionTerritory: uniqueName("Поземлен имот"),
                    contractValueEur: 2_000_000,
                },
            });

            // A document added inside the amendment, and the copy of the
            // original's contract left as it was.
            const agreementResult = await attachConcessionDocument({
                concessionId: amendmentId,
                type: ConcessionDocumentType.AmendmentAgreement,
            });
            const { concessionPublicationId } =
                await attachConcessionAmendmentNotice({
                    concessionId: amendmentId,
                });
            const amendmentCopies =
                await concessionDocumentTestingRepository.findByConcessionId(
                    amendmentId,
                );
            const contractCopyId = findContract(amendmentCopies)?.id ?? "";

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
            const mergedOriginal = await loadRequiredConcession(concessionId);
            expect(mergedOriginal.concessionName).toBe(amendedName);
            expect(mergedOriginal.concedentName).toBe(amendedConcedentName);
            expect(mergedOriginal.geoLat).toBe(amendedGeoLat);
            expect(mergedOriginal.geoLng).toBe(amendedGeoLng);
            expect(mergedOriginal.concessionTerritory).toBe(
                original.concessionTerritory,
            );
            expect(mergedOriginal.contractValueEur).toBe(
                original.contractValueEur,
            );
            expect(mergedOriginal.status).toBe(ConcessionStatus.Open);
            expect(mergedOriginal.publicationNumber).toBe(
                publicationNumberBeforeApply,
            );

            // The notice moved onto the original.
            const movedNotice =
                await concessionPublicationReadOnlyRepository.findAmendmentNoticeByConcessionId(
                    concessionId,
                );
            expect(movedNotice?.id).toBe(concessionPublicationId);

            // The added document was re-parented; the leftover copy is gone.
            const mergedDocuments =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(mergedDocuments.map((document) => document.id)).toContain(
                agreementResult.concessionDocumentId,
            );
            expect(mergedDocuments.map((document) => document.id)).toContain(
                originalContractId,
            );
            expect(
                await concessionDocumentTestingRepository.findById(
                    contractCopyId,
                ),
            ).toBeNull();

            // The amendment row is gone.
            expect(await concessionRepository.findById(amendmentId)).toBeNull();
        });

        // The other half of removing the ЗК read-only lock. A ЗК author can now
        // edit the fields the amendment notice reports, so apply-back has to
        // merge them: without this the change would be announced in a published
        // notice and then dropped, leaving the register saying the old thing with
        // no error anywhere
        // (docs/adr/0013-concession-amendment-publication-forms.md).
        it("merges the whole field set of an amendment of a ЗК concession", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Zk Apply Municipality"),
                concedentName: uniqueName("Zk Apply Concedent"),
            });
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                isAboveEuropeanThreshold: true,
                concessionName: uniqueName("Концесия от процедура"),
            });
            await forceOpenConcession({ concessionId });
            const amendmentId = await createAmendment(concessionId);

            const amendedTerritory = uniqueName("Поземлен имот");
            const amendedCpvCode = "45213000";
            const amendedValueEur = 3_000_000;
            const amendment = await loadRequiredConcession(amendmentId);
            expectSuccessResult(
                amendment.updateConcessionBasicData(
                    buildConcessionBasicDataInput(amendment, {
                        concessionTerritory: amendedTerritory,
                        mainCpvCode: amendedCpvCode,
                        contractValueEur: amendedValueEur,
                    }),
                ),
            );
            await concessionRepository.update(amendment);
            await attachConcessionAmendmentNotice({
                concessionId: amendmentId,
            });

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
            const mergedOriginal = await loadRequiredConcession(concessionId);
            expect(mergedOriginal.concessionTerritory).toBe(amendedTerritory);
            expect(mergedOriginal.mainCpvCode).toBe(amendedCpvCode);
            expect(mergedOriginal.contractValueEur).toBe(amendedValueEur);
            expect(mergedOriginal.status).toBe(ConcessionStatus.Open);
            expect(await concessionRepository.findById(amendmentId)).toBeNull();
        });

        it("promotes a version uploaded inside the amendment onto the original document", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const originalDocuments =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            const originalContractId =
                findContract(originalDocuments)?.id ?? "";
            const amendmentId = await createAmendment(concessionId);
            const amendmentCopies =
                await concessionDocumentTestingRepository.findByConcessionId(
                    amendmentId,
                );
            const contractCopyId = findContract(amendmentCopies)?.id ?? "";
            const { documentId: newVersionDocumentId } =
                await createPublicImageDocument({ scopeId: amendmentId });
            expectSuccessResult(
                await updateConcessionDocumentCurrentVersionAction({
                    concessionDocumentId: contractCopyId,
                    documentId: newVersionDocumentId,
                }),
            );

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
            const entriesAfter =
                await concessionDocumentTestingRepository.findEntriesByConcessionDocumentId(
                    originalContractId,
                );
            expect(entriesAfter).toHaveLength(2);
            const activeEntry = entriesAfter.find(
                (entry) => entry.activeUntil === null,
            );
            expect(activeEntry?.documentId).toBe(newVersionDocumentId);
            expect(activeEntry?.sourceConcessionDocumentEntryId).toBeNull();
        });

        it("is a no-op on redelivery, once the amendment row is gone", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            expectSuccessResult(await applyConcessionAmendment(amendmentId));

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
        });

        it("merges a joint amendment's renamed concedent and partner back onto the original", async () => {
            // Arrange
            const { concessionId, jointConcedentOrganizationIds } =
                await createJointConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            const amendment = await loadRequiredConcession(amendmentId);
            const renamedConcedent = uniqueName("Кмет на община Созопол");
            const renamedPartners = jointConcedentOrganizationIds.map(
                (organizationId, index) => ({
                    organizationId,
                    concedentName: uniqueName(`Министър партньор ${index + 1}`),
                }),
            );
            expectSuccessResult(
                amendment.updateConcessionBasicData(
                    buildConcessionBasicDataInput(amendment, {
                        concedentName: renamedConcedent,
                        jointConcedentNames: renamedPartners,
                    }),
                ),
            );
            await concessionRepository.update(amendment);

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
            const mergedOriginal = await loadRequiredConcession(concessionId);
            expect(mergedOriginal.concedentName).toBe(renamedConcedent);
            expect(mergedOriginal.jointConcedents).toEqual(renamedPartners);
        });

        it("deletes the joint concedents a joint amendment copied, leaving the original's", async () => {
            // Arrange
            const { concessionId, jointConcedentOrganizationIds } =
                await createJointConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            const copiedJointConcedentOrganizationIds =
                await concessionTestingRepository.findJointConcedentOrganizationIds(
                    amendmentId,
                );

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
            expect(copiedJointConcedentOrganizationIds).toEqual(
                jointConcedentOrganizationIds,
            );
            expect(await concessionRepository.findById(amendmentId)).toBeNull();
            expect(
                await concessionTestingRepository.findJointConcedentOrganizationIds(
                    amendmentId,
                ),
            ).toEqual([]);
            expect(
                await concessionTestingRepository.findJointConcedentOrganizationIds(
                    concessionId,
                ),
            ).toEqual(jointConcedentOrganizationIds);
        });

        it("frees the original to be amended again", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const firstAmendmentId = await createAmendment(concessionId);
            expectSuccessResult(
                await applyConcessionAmendment(firstAmendmentId),
            );

            // Act
            const result = await createConcessionAmendmentAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.amendmentId).not.toBe(firstAmendmentId);
        });

        it("permits an amendment that replaces a required document", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            const amendmentCopies =
                await concessionDocumentTestingRepository.findByConcessionId(
                    amendmentId,
                );
            const contractCopyId = findContract(amendmentCopies)?.id ?? "";
            // Marked deleted directly: the delete use case refuses the last
            // document of a required type, which is a different guard from the
            // merge check this exercises.
            await prisma.concessionDocument.update({
                where: { id: contractCopyId },
                data: { status: ConcessionDocumentStatus.Deleted },
            });
            const replacement = await attachConcessionDocument({
                concessionId: amendmentId,
                type: ConcessionDocumentType.ContractOriginal,
            });

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectSuccessResult(result);
            const mergedDocuments =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            const activeContracts = mergedDocuments.filter(
                (document) =>
                    document.type === ConcessionDocumentType.ContractOriginal &&
                    document.status === ConcessionDocumentStatus.Active,
            );
            expect(activeContracts).toHaveLength(1);
            expect(activeContracts[0]?.id).toBe(
                replacement.concessionDocumentId,
            );
        });

        it("resolves an applied amendment's published notice as the latest publication a second amendment would chain off", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const { concessionPublicationId: awardNoticeId } =
                await attachConcessionPublication({ concessionId });
            await markConcessionPublicationPublished({
                concessionPublicationId: awardNoticeId,
                publishedAt: new Date("2026-07-11T09:00:00.000Z"),
            });

            const firstAmendmentId = await createAmendment(concessionId);
            const firstNotice = await attachConcessionAmendmentNotice({
                concessionId: firstAmendmentId,
                correctsPublicationId: awardNoticeId,
            });
            expectSuccessResult(
                await applyConcessionAmendment(firstAmendmentId),
            );
            await markConcessionPublicationPublished({
                concessionPublicationId: firstNotice.concessionPublicationId,
                publishedAt: new Date("2026-08-11T09:00:00.000Z"),
            });

            // Act — what the second amendment's notice would chain off.
            const latestPublished =
                await concessionPublicationReadOnlyRepository.findLatestPublishedPublication(
                    concessionId,
                );

            // Assert
            expect(latestPublished?.id).toBe(
                firstNotice.concessionPublicationId,
            );
        });
    });

    describe("failure", () => {
        it("refuses to strip the original of a required document type", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            const amendmentCopies =
                await concessionDocumentTestingRepository.findByConcessionId(
                    amendmentId,
                );
            const contractCopyId = findContract(amendmentCopies)?.id ?? "";
            // Deleted straight through the repository: the delete use case refuses
            // the last document of a required type, which is the guard this one
            // stands behind for the merge.
            await prisma.concessionDocument.update({
                where: { id: contractCopyId },
                data: { status: ConcessionDocumentStatus.Deleted },
            });

            // Act
            const result = await applyConcessionAmendment(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const stillThere = await concessionRepository.findById(amendmentId);
            expect(stillThere).not.toBeNull();
        });

        // The conditional write apply-back stands on, exercised directly: a
        // concurrent termination is the change it exists to catch, and it can only
        // be observed by moving the row between the caller's read and its write.
        it("refuses the apply-back write when the original's status moved under it", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const original = await loadRequiredConcession(concessionId);
            const statusBeforeApply = original.status;
            await prisma.concession.update({
                where: { id: concessionId },
                data: {
                    status: ConcessionStatus.Terminated,
                    terminatedOn: new Date("2026-09-30T00:00:00.000Z"),
                },
            });

            // Act
            const updated = await concessionRepository.updateIfUnchanged(
                original,
                statusBeforeApply,
            );

            // Assert — the terminated entry is left alone rather than resurrected.
            expect(updated).toBe(false);
            const stillTerminated = await loadRequiredConcession(concessionId);
            expect(stillTerminated.status).toBe(ConcessionStatus.Terminated);
        });
    });
});

describe("discardConcessionAmendmentAction", () => {
    describe("success", () => {
        it("removes the notice, its form, the copied documents and the amendment row", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            const notice = await attachConcessionAmendmentNotice({
                concessionId: amendmentId,
            });
            const amendmentCopies =
                await concessionDocumentTestingRepository.findByConcessionId(
                    amendmentId,
                );
            expect(amendmentCopies.length).toBeGreaterThan(0);

            // Act
            const result = await discardConcessionAmendmentAction({
                amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.originalConcessionId).toBe(concessionId);
            expect(await concessionRepository.findById(amendmentId)).toBeNull();
            expect(
                await concessionDocumentTestingRepository.findByConcessionId(
                    amendmentId,
                ),
            ).toHaveLength(0);
            expect(
                await concessionPublicationReadOnlyRepository.findById(
                    notice.concessionPublicationId,
                ),
            ).toBeNull();
        });

        it("keeps the original's own documents, whose blobs the copies shared", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const originalDocuments =
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                );
            const originalEntries =
                await concessionDocumentTestingRepository.findEntriesByConcessionDocumentId(
                    findContract(originalDocuments)?.id ?? "",
                );
            const sharedDocumentId = originalEntries[0]?.documentId ?? "";
            const amendmentId = await createAmendment(concessionId);

            // Act
            expectSuccessResult(
                await discardConcessionAmendmentAction({ amendmentId }),
            );

            // Assert — the shared blob is still referenced by the original entry,
            // so it must not have been reclaimed.
            expect(
                await concessionDocumentTestingRepository.findDocumentById(
                    sharedDocumentId,
                ),
            ).not.toBeNull();
            expect(
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                ),
            ).toHaveLength(originalDocuments.length);
        });

        it("frees the original to be amended again", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            expectSuccessResult(
                await discardConcessionAmendmentAction({ amendmentId }),
            );

            // Act
            const result = await createConcessionAmendmentAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
        });

        it("removes the joint concedents a joint amendment copied, leaving the original's", async () => {
            // Arrange
            const { concessionId, jointConcedentOrganizationIds } =
                await createJointConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            const copiedJointConcedentOrganizationIds =
                await concessionTestingRepository.findJointConcedentOrganizationIds(
                    amendmentId,
                );

            // Act
            const result = await discardConcessionAmendmentAction({
                amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(copiedJointConcedentOrganizationIds).toEqual(
                jointConcedentOrganizationIds,
            );
            expect(await concessionRepository.findById(amendmentId)).toBeNull();
            expect(
                await concessionTestingRepository.findJointConcedentOrganizationIds(
                    amendmentId,
                ),
            ).toEqual([]);
            expect(
                await concessionTestingRepository.findJointConcedentOrganizationIds(
                    concessionId,
                ),
            ).toEqual(jointConcedentOrganizationIds);
        });
    });

    describe("failure", () => {
        it("refuses a concession that is not an amendment", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();

            // Act
            const result = await discardConcessionAmendmentAction({
                amendmentId: concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("refuses an amendment whose notice has left draft", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            await prisma.concession.update({
                where: { id: amendmentId },
                data: { status: ConcessionStatus.PendingPublication },
            });

            // Act
            const result = await discardConcessionAmendmentAction({
                amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("the amendment on the read paths", () => {
    describe("success", () => {
        it("keeps the amendment out of the concedent's listing", async () => {
            // Arrange
            const { organizationId, concessionId } =
                await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);

            // Act
            const page = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 25,
                order: "asc",
                concedentOrganizationId: organizationId,
            });

            // Assert
            const ids = page.items.map((item) => item.id);
            expect(ids).toContain(concessionId);
            expect(ids).not.toContain(amendmentId);
            expect(page.total).toBe(1);
            const row = page.items.find((item) => item.id === concessionId);
            expect(row?.amendmentId).toBe(amendmentId);
            expect(row?.amendmentStatus).toBe(ConcessionStatus.Draft);
            expect(row?.canCreateAmendment).toBe(false);
        });

        it("keeps the amendment off the public map even though it copied a Lot ID", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            // The copied row is given the published status the map filters on, so
            // only the amendment filter can keep it out.
            await prisma.concession.update({
                where: { id: amendmentId },
                data: { status: ConcessionStatus.Open },
            });

            // Act
            const pins =
                await concessionReadOnlyRepository.findAllForPublicMap();

            // Assert
            const ids = pins.map((pin) => pin.id);
            expect(ids).toContain(concessionId);
            expect(ids).not.toContain(amendmentId);
        });
    });
});

describe("createConcessionDocumentAction inside an amendment", () => {
    describe("success", () => {
        it("accepts the допълнително споразумение, which only an amendment may carry", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const amendmentId = await createAmendment(concessionId);
            const { documentId } = await createPublicImageDocument({
                scopeId: amendmentId,
            });

            // Act
            const result = await createConcessionDocumentAction({
                concessionId: amendmentId,
                documentId,
                type: ConcessionDocumentType.AmendmentAgreement,
                description: "Допълнително споразумение",
            });

            // Assert
            expectSuccessResult(result);
        });

        it("attaches the second amendment's споразумение beside the copy of the previous amendment's", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await applyFirstAmendmentWithActs(concessionId);
            const secondAmendmentId = await createAmendment(concessionId);
            const copies =
                await concessionDocumentTestingRepository.findByConcessionId(
                    secondAmendmentId,
                );
            const copiedAgreement = copies.find(
                (document) =>
                    document.type === ConcessionDocumentType.AmendmentAgreement,
            );
            const { documentId } = await createPublicImageDocument({
                scopeId: secondAmendmentId,
            });

            // Act
            const result = await createConcessionDocumentAction({
                concessionId: secondAmendmentId,
                documentId,
                type: ConcessionDocumentType.AmendmentAgreement,
                description: "Допълнително споразумение",
            });

            // Assert — a sibling document, not a new version of the inherited
            // copy, which apply-back would sync over the first amendment's act.
            expectSuccessResult(result);
            expect(result.value.concessionDocumentId).not.toBe(
                copiedAgreement?.id,
            );
            const copiedEntries =
                await concessionDocumentTestingRepository.findEntriesByConcessionDocumentId(
                    copiedAgreement?.id ?? "",
                );
            expect(copiedEntries).toHaveLength(1);
            expect(copiedEntries[0]?.documentId).not.toBe(documentId);
        });
    });

    describe("failure", () => {
        it("refuses the same type on a concession that is not an amendment", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            const { documentId } = await createPublicImageDocument({
                scopeId: concessionId,
            });

            // Act
            const result = await createConcessionDocumentAction({
                concessionId,
                documentId,
                type: ConcessionDocumentType.AmendmentAgreement,
                description: "Допълнително споразумение",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("updateConcessionDocumentStatusAction inside an amendment", () => {
    describe("success", () => {
        it("deletes a previous amendment's copied споразумение, which is merged history rather than the required set", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await applyFirstAmendmentWithActs(concessionId);
            const secondAmendmentId = await createAmendment(concessionId);
            const copies =
                await concessionDocumentTestingRepository.findByConcessionId(
                    secondAmendmentId,
                );
            const copiedAgreement = copies.find(
                (document) =>
                    document.type === ConcessionDocumentType.AmendmentAgreement,
            );

            // Act
            const result = await updateConcessionDocumentStatusAction({
                concessionDocumentId: copiedAgreement?.id ?? "",
            });

            // Assert
            expectSuccessResult(result);
            const deleted = await concessionDocumentTestingRepository.findById(
                copiedAgreement?.id ?? "",
            );
            expect(deleted?.status).toBe(ConcessionDocumentStatus.Deleted);
        });
    });

    describe("failure", () => {
        it("refuses to delete the amendment's own споразумение while only a previous amendment's copy would remain", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await applyFirstAmendmentWithActs(concessionId);
            const secondAmendmentId = await createAmendment(concessionId);
            const { concessionDocumentId: ownAgreementId } =
                await attachConcessionDocument({
                    concessionId: secondAmendmentId,
                    type: ConcessionDocumentType.AmendmentAgreement,
                });

            // Act
            const result = await updateConcessionDocumentStatusAction({
                concessionDocumentId: ownAgreementId,
            });

            // Assert — the copy cannot carry the second amendment's
            // requirement, so its own act is held back like the last one.
            expectFailureResult(result, { kind: failureKind.state });
            const stillActive =
                await concessionDocumentTestingRepository.findById(
                    ownAgreementId,
                );
            expect(stillActive?.status).toBe(ConcessionDocumentStatus.Active);
        });
    });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";

import {
    areAllSiblingsPublished,
    type ConcessionPublicationSetSibling,
    findEndedExternalSibling,
    isHeldSibling,
    loadPublicationSetSiblings,
    shouldHoldPublication,
    unwindPublicationSet,
} from "../../application/concession-publication-set";
import { ConcessionPublication } from "../../domain/concession-publication";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";

const {
    findAllByConcessionIdMock,
    findPublicationFormMock,
    withdrawPublicationMock,
    getConcessionMock,
    returnConcessionToDraftMock,
    logCurrentUserOperationMock,
    runWithActorMock,
} = vi.hoisted(() => ({
    findAllByConcessionIdMock: vi.fn(),
    findPublicationFormMock: vi.fn(),
    withdrawPublicationMock: vi.fn(),
    getConcessionMock: vi.fn(),
    returnConcessionToDraftMock: vi.fn(),
    logCurrentUserOperationMock: vi.fn(),
    runWithActorMock: vi.fn((_actor: unknown, operation: () => unknown) =>
        operation(),
    ),
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormReadOnlyRepository: { findById: findPublicationFormMock },
    publicationFormService: { withdrawPublication: withdrawPublicationMock },
}));

vi.mock("@/building-blocks/application-log", async (original) => ({
    ...(await original<typeof import("@/building-blocks/application-log")>()),
    applicationLogActorContext: { runWithActor: runWithActorMock },
    logCurrentUserOperation: logCurrentUserOperationMock,
}));

vi.mock("@/modules/concessions/features/concession", () => ({
    getConcession: getConcessionMock,
    returnConcessionToDraft: returnConcessionToDraftMock,
}));

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findAllByConcessionId: findAllByConcessionIdMock,
    },
}));

const tedFormKeys: ReadonlySet<string> = new Set([
    ConcessionPublicationFormKey.TedAwardNotice,
    ConcessionPublicationFormKey.TedAmendmentNotice,
]);

function hasExternalPublisher(formKey: string): boolean {
    return tedFormKeys.has(formKey);
}

function sibling(
    formKey: ConcessionPublicationFormKey,
    formStatus: PublicationFormStatus | null,
): ConcessionPublicationSetSibling {
    return {
        publication: new ConcessionPublication({
            id: createUuid(),
            concessionId: createUuid(),
            publicationFormId: createUuid(),
            formKey,
            kind: ConcessionPublicationKind.AwardNotice,
            status: ConcessionPublicationStatus.Draft,
            correctsPublicationId: null,
            noticeIdentifier: null,
            publicationNumber: null,
            publishedAt: null,
            stateGazetteIssueNumber: null,
            stateGazetteIssueDate: null,
            stateGazetteIssueDeferredAt: null,
            modificationGround: null,
        }),
        formStatus,
    };
}

describe("shouldHoldPublication", () => {
    describe("success", () => {
        it("returns true for the Формуляр while its TED sibling is unpublished", () => {
            // Arrange
            const siblings = [
                sibling(
                    ConcessionPublicationFormKey.TedAwardNotice,
                    PublicationFormStatus.Submitting,
                ),
            ];

            // Act
            const isHeld = shouldHoldPublication(
                siblings,
                hasExternalPublisher,
            );

            // Assert
            expect(isHeld).toBe(true);
        });

        it("returns false once the TED sibling has published", () => {
            // Arrange
            const siblings = [
                sibling(
                    ConcessionPublicationFormKey.TedAwardNotice,
                    PublicationFormStatus.Published,
                ),
            ];

            // Act
            const isHeld = shouldHoldPublication(
                siblings,
                hasExternalPublisher,
            );

            // Assert
            expect(isHeld).toBe(false);
        });

        it("returns false for a form published alone", () => {
            // Act
            const isHeld = shouldHoldPublication([], hasExternalPublisher);

            // Assert
            expect(isHeld).toBe(false);
        });

        it("returns false for the TED notice itself, whose only sibling publishes nowhere", () => {
            // Arrange
            const siblings = [
                sibling(
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    PublicationFormStatus.Submitting,
                ),
            ];

            // Act
            const isHeld = shouldHoldPublication(
                siblings,
                hasExternalPublisher,
            );

            // Assert
            expect(isHeld).toBe(false);
        });
    });
});

describe("findEndedExternalSibling", () => {
    describe("success", () => {
        it.each([
            PublicationFormStatus.ReadyToSubmit,
            PublicationFormStatus.PublicationFailed,
        ])(
            "returns the TED sibling whose attempt ended at %s",
            (formStatus) => {
                // Arrange
                const tedSibling = sibling(
                    ConcessionPublicationFormKey.TedAwardNotice,
                    formStatus,
                );

                // Act
                const ended = findEndedExternalSibling(
                    [tedSibling],
                    hasExternalPublisher,
                );

                // Assert
                expect(ended).toBe(tedSibling);
            },
        );

        it.each([
            PublicationFormStatus.Submitting,
            PublicationFormStatus.Submitted,
            PublicationFormStatus.Published,
            null,
        ])("returns undefined for a TED sibling at %s", (formStatus) => {
            // Act
            const ended = findEndedExternalSibling(
                [
                    sibling(
                        ConcessionPublicationFormKey.TedAwardNotice,
                        formStatus,
                    ),
                ],
                hasExternalPublisher,
            );

            // Assert
            expect(ended).toBeUndefined();
        });

        it("returns undefined for an internal-only sibling back at ReadyToSubmit", () => {
            // Act
            const ended = findEndedExternalSibling(
                [
                    sibling(
                        ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                        PublicationFormStatus.ReadyToSubmit,
                    ),
                ],
                hasExternalPublisher,
            );

            // Assert
            expect(ended).toBeUndefined();
        });
    });
});

describe("isHeldSibling", () => {
    describe("success", () => {
        it("returns true for an internal-only form parked at Submitted", () => {
            // Act
            const isHeld = isHeldSibling(
                sibling(
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    PublicationFormStatus.Submitted,
                ),
            );

            // Assert
            expect(isHeld).toBe(true);
        });

        it.each([
            [
                ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                PublicationFormStatus.Published,
            ],
            [
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                PublicationFormStatus.Submitted,
            ],
            [
                ConcessionPublicationFormKey.TedAwardNotice,
                PublicationFormStatus.Submitted,
            ],
        ])("returns false for %s at %s", (formKey, formStatus) => {
            // Act
            const isHeld = isHeldSibling(sibling(formKey, formStatus));

            // Assert
            expect(isHeld).toBe(false);
        });
    });
});

describe("areAllSiblingsPublished", () => {
    describe("success", () => {
        it("returns true when every sibling has published, or there is none", () => {
            // Act
            const allPublished = areAllSiblingsPublished([
                sibling(
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    PublicationFormStatus.Published,
                ),
            ]);
            const alone = areAllSiblingsPublished([]);

            // Assert
            expect(allPublished).toBe(true);
            expect(alone).toBe(true);
        });

        it("returns false while a sibling is still held", () => {
            // Act
            const allPublished = areAllSiblingsPublished([
                sibling(
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    PublicationFormStatus.Submitted,
                ),
            ]);

            // Assert
            expect(allPublished).toBe(false);
        });
    });
});

function concessionPublication(
    overrides: Partial<{
        concessionId: string;
        kind: ConcessionPublicationKind;
    }> = {},
): ConcessionPublication {
    return new ConcessionPublication({
        id: createUuid(),
        concessionId: createUuid(),
        publicationFormId: createUuid(),
        formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
        kind: ConcessionPublicationKind.AwardNotice,
        status: ConcessionPublicationStatus.Draft,
        correctsPublicationId: null,
        noticeIdentifier: null,
        publicationNumber: null,
        publishedAt: null,
        stateGazetteIssueNumber: null,
        stateGazetteIssueDate: null,
        stateGazetteIssueDeferredAt: null,
        modificationGround: null,
        ...overrides,
    });
}

describe("loadPublicationSetSiblings", () => {
    beforeEach(() => {
        findAllByConcessionIdMock.mockReset();
        findPublicationFormMock.mockReset();
    });

    describe("success", () => {
        it("returns the other same-kind rows of the concession with their live form status", async () => {
            // Arrange
            const publication = concessionPublication();
            const concessionId = publication.concessionId;
            const sameKindSibling = concessionPublication({
                concessionId,
                kind: ConcessionPublicationKind.AwardNotice,
            });
            const otherKindRow = concessionPublication({
                concessionId,
                kind: ConcessionPublicationKind.AmendmentNotice,
            });
            findAllByConcessionIdMock.mockResolvedValue([
                publication,
                sameKindSibling,
                otherKindRow,
            ]);
            findPublicationFormMock.mockResolvedValue({
                status: PublicationFormStatus.Submitted,
            });

            // Act
            const siblings = await loadPublicationSetSiblings(publication);

            // Assert
            expect(findAllByConcessionIdMock).toHaveBeenCalledWith(
                concessionId,
            );
            expect(findPublicationFormMock).toHaveBeenCalledTimes(1);
            expect(findPublicationFormMock).toHaveBeenCalledWith(
                sameKindSibling.publicationFormId,
            );
            expect(siblings).toEqual([
                {
                    publication: sameKindSibling,
                    formStatus: PublicationFormStatus.Submitted,
                },
            ]);
        });

        it("reports a null form status for a sibling whose form is not found", async () => {
            // Arrange
            const publication = concessionPublication();
            const laterRow = concessionPublication({
                concessionId: publication.concessionId,
            });
            findAllByConcessionIdMock.mockResolvedValue([
                publication,
                laterRow,
            ]);
            findPublicationFormMock.mockResolvedValue(undefined);

            // Act
            const siblings = await loadPublicationSetSiblings(publication);

            // Assert
            expect(siblings).toEqual([
                { publication: laterRow, formStatus: null },
            ]);
        });
    });
});

describe("unwindPublicationSet", () => {
    const concessionId = createUuid();
    const failedPublication = concessionPublication({ concessionId });
    const heldPublication = concessionPublication({ concessionId });
    const heldSiblings: ConcessionPublicationSetSibling[] = [
        {
            publication: heldPublication,
            formStatus: PublicationFormStatus.Submitted,
        },
    ];
    const actorUserId = createUuid();

    beforeEach(() => {
        withdrawPublicationMock.mockReset();
        getConcessionMock.mockReset();
        returnConcessionToDraftMock.mockReset();
        logCurrentUserOperationMock.mockReset();
        runWithActorMock.mockClear();
    });

    describe("success", () => {
        it("withdraws each held form, returns the concession to draft and logs the withdrawal under the last updater", async () => {
            // Arrange
            withdrawPublicationMock.mockResolvedValue(success());
            returnConcessionToDraftMock.mockResolvedValue(success());
            getConcessionMock.mockResolvedValue({
                updatedByUserId: actorUserId,
            });

            // Act
            await unwindPublicationSet(
                failedPublication,
                PublicationFormStatus.PublicationFailed,
                heldSiblings,
            );

            // Assert
            expect(withdrawPublicationMock).toHaveBeenCalledWith(
                heldPublication.publicationFormId,
            );
            expect(returnConcessionToDraftMock).toHaveBeenCalledWith(
                concessionId,
            );
            expect(runWithActorMock).toHaveBeenCalledWith(
                { userId: actorUserId, ipAddress: null },
                expect.any(Function),
            );
            expect(logCurrentUserOperationMock).toHaveBeenCalledWith({
                moduleType: applicationLogModuleType.concession,
                operationType:
                    applicationLogOperationType.withdrawHeldConcessionPublications,
                context: {
                    concessionId,
                    failedConcessionPublicationId: failedPublication.id,
                    failedFormStatus: PublicationFormStatus.PublicationFailed,
                    withdrawnConcessionPublicationIds: [heldPublication.id],
                },
            });
        });

        it("returns the concession to draft without logging when no form was held", async () => {
            // Arrange
            returnConcessionToDraftMock.mockResolvedValue(success());

            // Act
            await unwindPublicationSet(
                failedPublication,
                PublicationFormStatus.PublicationFailed,
                [],
            );

            // Assert
            expect(withdrawPublicationMock).not.toHaveBeenCalled();
            expect(returnConcessionToDraftMock).toHaveBeenCalledWith(
                concessionId,
            );
            expect(logCurrentUserOperationMock).not.toHaveBeenCalled();
        });

        it("skips the log when the concession cannot be found", async () => {
            // Arrange
            withdrawPublicationMock.mockResolvedValue(success());
            returnConcessionToDraftMock.mockResolvedValue(success());
            getConcessionMock.mockResolvedValue(null);

            // Act
            await unwindPublicationSet(
                failedPublication,
                PublicationFormStatus.PublicationFailed,
                heldSiblings,
            );

            // Assert
            expect(withdrawPublicationMock).toHaveBeenCalledTimes(1);
            expect(logCurrentUserOperationMock).not.toHaveBeenCalled();
        });

        it("skips the log when the concession has no last updater", async () => {
            // Arrange
            withdrawPublicationMock.mockResolvedValue(success());
            returnConcessionToDraftMock.mockResolvedValue(success());
            getConcessionMock.mockResolvedValue({ updatedByUserId: null });

            // Act
            await unwindPublicationSet(
                failedPublication,
                PublicationFormStatus.PublicationFailed,
                heldSiblings,
            );

            // Assert
            expect(logCurrentUserOperationMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("throws naming the held form when it cannot be withdrawn, and leaves the concession untouched", async () => {
            // Arrange
            withdrawPublicationMock.mockResolvedValue(
                failure({
                    kind: failureKind.state,
                    messageKeyword: "publication.withdraw.blocked",
                }),
            );

            // Act
            const unwind = unwindPublicationSet(
                failedPublication,
                PublicationFormStatus.PublicationFailed,
                heldSiblings,
            );

            // Assert
            await expect(unwind).rejects.toThrow(
                `Withdrawing held form ${heldPublication.publicationFormId} after publication failure of form ${failedPublication.publicationFormId} failed: publication.withdraw.blocked`,
            );
            expect(returnConcessionToDraftMock).not.toHaveBeenCalled();
            expect(logCurrentUserOperationMock).not.toHaveBeenCalled();
        });

        it("throws naming the concession when it cannot return to draft, and does not log", async () => {
            // Arrange
            withdrawPublicationMock.mockResolvedValue(success());
            returnConcessionToDraftMock.mockResolvedValue(
                failure({
                    kind: failureKind.state,
                    messageKeyword: "concession.return.blocked",
                }),
            );

            // Act
            const unwind = unwindPublicationSet(
                failedPublication,
                PublicationFormStatus.PublicationFailed,
                heldSiblings,
            );

            // Assert
            await expect(unwind).rejects.toThrow(
                `Returning concession ${concessionId} to draft after publication failure of form ${failedPublication.publicationFormId} failed: concession.return.blocked`,
            );
            expect(logCurrentUserOperationMock).not.toHaveBeenCalled();
        });
    });
});

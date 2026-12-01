import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    type ConcessionStepCompletionInput,
    resolveConcessionStepCompletion,
} from "../../application/get-concession-step-completion/concession-step-completion-rules";
import { Concession } from "../../domain/concession";
import { ConcessionStatus } from "../../domain/concession-status";

const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const awardNoticeId = "award-notice-1";
const amendmentNoticeId = "amendment-notice-1";

const nonDraftStatuses = [
    ConcessionStatus.PendingPublication,
    ConcessionStatus.Open,
    ConcessionStatus.Terminated,
] as const;

function draftOriginal(
    overrides: Partial<ConcessionStepCompletionInput> = {},
): ConcessionStepCompletionInput {
    return {
        concessionStatus: ConcessionStatus.Draft,
        isAmendment: false,
        isBasicDataComplete: false,
        hasOwnPublicationForm: false,
        publicationForms: [],
        areDocumentsComplete: false,
        areDocumentsLockedByAmendment: false,
        isAwaitingGazetteConfirmation: false,
        isAwaitingCompanionPublication: false,
        ...overrides,
    };
}

function publishedOriginal(
    status: ConcessionStatus = ConcessionStatus.Open,
    overrides: Partial<ConcessionStepCompletionInput> = {},
): ConcessionStepCompletionInput {
    return draftOriginal({
        concessionStatus: status,
        isBasicDataComplete: false,
        hasOwnPublicationForm: true,
        publicationForms: [
            {
                publicationId: awardNoticeId,
                status: PublicationFormStatus.Published,
            },
        ],
        areDocumentsComplete: true,
        ...overrides,
    });
}

function draftAmendment(
    overrides: Partial<ConcessionStepCompletionInput> = {},
): ConcessionStepCompletionInput {
    return draftOriginal({
        isAmendment: true,
        isBasicDataComplete: true,
        publicationForms: [
            {
                publicationId: awardNoticeId,
                status: PublicationFormStatus.Published,
            },
        ],
        areDocumentsComplete: false,
        ...overrides,
    });
}

describe("resolveConcessionStepCompletion", () => {
    describe("success", () => {
        describe("basic data", () => {
            it("returns complete for a draft whose publication validation passes", () => {
                // Arrange
                const input = draftOriginal({ isBasicDataComplete: true });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.basicData).toBe("complete");
            });

            it.each([
                ConcessionLaw.Zuchk,
                ConcessionLaw.Zpb,
                ConcessionLaw.Zv,
            ] as const)(
                "returns complete for a %s draft holding only its name, law, subject and point on the map",
                (law) => {
                    // Arrange
                    const createResult = Concession.create({
                        concedentOrganizationId,
                        law,
                        concessionName: "Концесия за морски плаж Централен",
                        concedentName: "Кмет на община Тестово",
                        concedentType: ConcedentType.State,
                    });
                    expectSuccessResult(createResult);
                    const { concession } = createResult.value;
                    expectSuccessResult(
                        concession.updateSpecialLawBasicData({
                            concessionName: concession.concessionName,
                            concedentName: "Кмет на община Тестово",
                            geoLat: 42.5,
                            geoLng: 27.47,
                        }),
                    );
                    const input = draftOriginal({
                        isBasicDataComplete:
                            concession.validateForPublication().isSuccess,
                    });

                    // Act
                    const result = resolveConcessionStepCompletion(input);

                    // Assert
                    expect(result.basicData).toBe("complete");
                },
            );

            it("returns inProgress for a draft whose publication validation fails", () => {
                // Arrange
                const input = draftOriginal({ isBasicDataComplete: false });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.basicData).toBe("inProgress");
            });

            it("returns complete for a draft amendment whose publication validation passes", () => {
                // Arrange
                const input = draftAmendment({ isBasicDataComplete: true });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.basicData).toBe("complete");
            });

            it.each(nonDraftStatuses)(
                "returns locked for a concession in %s",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status, {
                        isBasicDataComplete: true,
                    });

                    // Act
                    const result = resolveConcessionStepCompletion(input);

                    // Assert
                    expect(result.basicData).toBe("locked");
                },
            );
        });

        describe("publication forms", () => {
            it.each([
                [PublicationFormStatus.Draft, "inProgress"],
                [PublicationFormStatus.PublicationFailed, "inProgress"],
                [PublicationFormStatus.ReadyToSubmit, "complete"],
                [PublicationFormStatus.Submitting, "locked"],
                [PublicationFormStatus.Submitted, "locked"],
                [PublicationFormStatus.Published, "locked"],
            ] as const)("maps a form in %s to %s", (status, expected) => {
                // Arrange
                const input = draftOriginal({
                    hasOwnPublicationForm: true,
                    publicationForms: [
                        { publicationId: awardNoticeId, status },
                    ],
                });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.publicationFormsById[awardNoticeId]).toBe(
                    expected,
                );
            });

            it("returns inProgress for the step of a draft original without an award notice", () => {
                // Arrange
                const input = draftOriginal({
                    hasOwnPublicationForm: false,
                    publicationForms: [],
                });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("inProgress");
                expect(result.publicationFormsById).toEqual({});
            });

            it("returns inProgress for the step of an amendment without its own notice despite the published award notice", () => {
                // Arrange
                const input = draftAmendment({ hasOwnPublicationForm: false });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("inProgress");
                expect(result.publicationFormsById[awardNoticeId]).toBe(
                    "locked",
                );
            });

            it("returns inProgress for the step while any form is inProgress", () => {
                // Arrange
                const input = draftAmendment({
                    hasOwnPublicationForm: true,
                    publicationForms: [
                        {
                            publicationId: awardNoticeId,
                            status: PublicationFormStatus.Published,
                        },
                        {
                            publicationId: amendmentNoticeId,
                            status: PublicationFormStatus.Draft,
                        },
                    ],
                });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("inProgress");
            });

            it("returns complete for the step when a form is complete and none is inProgress", () => {
                // Arrange
                const input = draftAmendment({
                    hasOwnPublicationForm: true,
                    publicationForms: [
                        {
                            publicationId: awardNoticeId,
                            status: PublicationFormStatus.Published,
                        },
                        {
                            publicationId: amendmentNoticeId,
                            status: PublicationFormStatus.ReadyToSubmit,
                        },
                    ],
                });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("complete");
            });

            it("returns complete for the step of a draft original whose award notice is validated", () => {
                // Arrange
                const input = draftOriginal({
                    hasOwnPublicationForm: true,
                    publicationForms: [
                        {
                            publicationId: awardNoticeId,
                            status: PublicationFormStatus.ReadyToSubmit,
                        },
                    ],
                });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.publicationForms).toBe("complete");
            });

            it.each(nonDraftStatuses)(
                "returns locked for the step of an original in %s",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status);

                    // Act
                    const result = resolveConcessionStepCompletion(input);

                    // Assert
                    expect(result.publicationForms).toBe("locked");
                },
            );
        });

        describe("documents", () => {
            it("returns locked for an original whose amendment exists whatever its own documents", () => {
                // Arrange
                const input = publishedOriginal(ConcessionStatus.Open, {
                    areDocumentsLockedByAmendment: true,
                });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.documents).toBe("locked");
            });

            it("returns complete for a draft original with every required type present", () => {
                // Arrange
                const input = draftOriginal({ areDocumentsComplete: true });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.documents).toBe("complete");
            });

            it("returns inProgress for a draft original missing a required type", () => {
                // Arrange
                const input = draftOriginal({ areDocumentsComplete: false });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.documents).toBe("inProgress");
            });

            it("returns complete for a draft amendment with both amendment types attached", () => {
                // Arrange
                const input = draftAmendment({ areDocumentsComplete: true });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.documents).toBe("complete");
            });

            it("returns inProgress for a draft amendment missing one of them", () => {
                // Arrange
                const input = draftAmendment({ areDocumentsComplete: false });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.documents).toBe("inProgress");
            });

            it.each([false, true])(
                "returns locked for a concession pending publication when amendment is %s",
                (isAmendment) => {
                    // Arrange
                    const input = publishedOriginal(
                        ConcessionStatus.PendingPublication,
                        { isAmendment },
                    );

                    // Act
                    const result = resolveConcessionStepCompletion(input);

                    // Assert
                    expect(result.documents).toBe("locked");
                },
            );

            it("returns inProgress for an open concession without an amendment", () => {
                // Arrange
                const input = publishedOriginal(ConcessionStatus.Open, {
                    areDocumentsComplete: true,
                });

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.documents).toBe("inProgress");
            });

            it("returns locked for a terminated concession", () => {
                // Arrange
                const input = publishedOriginal(ConcessionStatus.Terminated);

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.documents).toBe("locked");
            });
        });

        describe("publication", () => {
            it("returns inProgress while the award notice awaits its Държавен вестник issue", () => {
                // Arrange
                const input = publishedOriginal(
                    ConcessionStatus.PendingPublication,
                    { isAwaitingGazetteConfirmation: true },
                );

                // Act
                const result = resolveConcessionStepCompletion(input);

                // Assert
                expect(result.publication).toBe("inProgress");
            });

            it.each([
                ConcessionStatus.Draft,
                ConcessionStatus.PendingPublication,
                ConcessionStatus.Open,
                ConcessionStatus.Terminated,
            ])(
                "returns null for a concession in %s that awaits no confirmation",
                (status) => {
                    // Arrange
                    const input = publishedOriginal(status);

                    // Act
                    const result = resolveConcessionStepCompletion(input);

                    // Assert
                    expect(result.publication).toBeNull();
                },
            );
        });
    });
});

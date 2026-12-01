import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { buildConcession } from "./concession-publication-fixtures";

const { findAllByConcessionIdMock, findPublicationFormMock } = vi.hoisted(
    () => ({
        findAllByConcessionIdMock: vi.fn(),
        findPublicationFormMock: vi.fn(),
    }),
);

vi.mock(
    "../../infrastructure/concession-publication-read-only-repository",
    () => ({
        concessionPublicationReadOnlyRepository: {
            findAllByConcessionId: findAllByConcessionIdMock,
        },
    }),
);

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormReadOnlyRepository: { findById: findPublicationFormMock },
}));

const { getConcessionPublicationSubmitState } = await import(
    "../../application/get-concession-publication-submit-state/get-concession-publication-submit-state"
);

const concession = buildConcession({ isAboveEuropeanThreshold: false });
const publicationFormId = createUuid();

function awardLink() {
    return {
        id: createUuid(),
        concessionId: concession.id,
        publicationFormId,
        formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
        kind: ConcessionPublicationKind.AwardNotice,
        modificationGround: null,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getConcessionPublicationSubmitState", () => {
    describe("success", () => {
        it("reports the set ready to submit when its form is ready to submit", async () => {
            // Arrange
            const link = awardLink();
            findAllByConcessionIdMock.mockResolvedValue([link]);
            findPublicationFormMock.mockResolvedValue({
                status: PublicationFormStatus.ReadyToSubmit,
            });

            // Act
            const result =
                await getConcessionPublicationSubmitState(concession);

            // Assert
            expectSuccessResult(result);
            expect(findAllByConcessionIdMock).toHaveBeenCalledWith(
                concession.id,
            );
            expect(findPublicationFormMock).toHaveBeenCalledWith(
                publicationFormId,
            );
            expect(result.value.readyToSubmit.isSuccess).toBe(true);
            expect(result.value.forms).toEqual([
                {
                    concessionPublicationId: link.id,
                    formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
                    formTitleKeyword:
                        str.concessions.publication.formNames.bgAwardNotice,
                    readyToSubmit: { isSuccess: true },
                },
            ]);
        });

        it("reports the set not ready to submit while its form is still a draft", async () => {
            // Arrange
            findAllByConcessionIdMock.mockResolvedValue([awardLink()]);
            findPublicationFormMock.mockResolvedValue({
                status: PublicationFormStatus.Draft,
            });

            // Act
            const result =
                await getConcessionPublicationSubmitState(concession);

            // Assert
            expectSuccessResult(result);
            expect(result.value.readyToSubmit.isSuccess).toBe(false);
            expect(result.value.readyToSubmit).toMatchObject({
                error: {
                    kind: failureKind.state,
                    messageKeyword:
                        keywords.concessions.errors
                            .publicationFormNotReadyToSubmit,
                },
            });
        });
    });

    describe("failure", () => {
        it("reports not found when the concession has no link for a required form", async () => {
            // Arrange
            findAllByConcessionIdMock.mockResolvedValue([]);

            // Act
            const result =
                await getConcessionPublicationSubmitState(concession);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.notFound,
            );
            expect(findPublicationFormMock).not.toHaveBeenCalled();
        });

        it("reports not found when the required form keys cannot be resolved", async () => {
            // Arrange
            const unthresholdedConcession = buildConcession({
                isAboveEuropeanThreshold: null,
            });
            findAllByConcessionIdMock.mockResolvedValue([awardLink()]);

            // Act
            const result = await getConcessionPublicationSubmitState(
                unthresholdedConcession,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(findPublicationFormMock).not.toHaveBeenCalled();
        });

        it("reports not found when a linked publication form cannot be read", async () => {
            // Arrange
            findAllByConcessionIdMock.mockResolvedValue([awardLink()]);
            findPublicationFormMock.mockResolvedValue(null);

            // Act
            const result =
                await getConcessionPublicationSubmitState(concession);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.resource).toBe("publicationForm");
        });
    });
});

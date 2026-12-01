import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import {
    buildConcession,
    buildConcessionPublication,
} from "./concession-publication-fixtures";

const {
    findByIdMock,
    updateMock,
    submitDraftMock,
    awaitsPublicationConfirmationMock,
    createConcessionBindingResolverMock,
} = vi.hoisted(() => ({
    findByIdMock: vi.fn(),
    updateMock: vi.fn(),
    submitDraftMock: vi.fn(),
    awaitsPublicationConfirmationMock: vi.fn(),
    createConcessionBindingResolverMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransactionForResult: (operation: () => unknown) => operation(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: {
        submitDraft: submitDraftMock,
        awaitsPublicationConfirmation: awaitsPublicationConfirmationMock,
    },
}));

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findById: findByIdMock,
        update: updateMock,
    },
}));

vi.mock("../../application/concession-binding-resolver", () => ({
    createConcessionBindingResolver: createConcessionBindingResolverMock,
}));

const { submitConcessionPublication, submitConcessionPublicationSet } =
    await import(
        "../../application/submit-concession-publication/submit-concession-publication"
    );

const noticeAuthorEmail = "officer@concedent.example";
const resolver = { resolve: vi.fn() };
const concession = buildConcession();
const submittedOutcome = (submissionId: string) =>
    success({ outcome: "submitted", submissionId });

beforeEach(() => {
    vi.clearAllMocks();
    createConcessionBindingResolverMock.mockReturnValue(resolver);
    awaitsPublicationConfirmationMock.mockReturnValue(false);
    updateMock.mockResolvedValue(undefined);
});

describe("submitConcessionPublication", () => {
    describe("success", () => {
        it("submits the publication's form and reports the submission as awaiting Gazette confirmation", async () => {
            // Arrange
            const publication = buildConcessionPublication({
                concessionId: concession.id,
                status: ConcessionPublicationStatus.ReadyToSubmit,
            });
            findByIdMock.mockResolvedValue(publication);
            const submissionId = createUuid();
            submitDraftMock.mockResolvedValue(submittedOutcome(submissionId));
            awaitsPublicationConfirmationMock.mockReturnValue(true);

            // Act
            const result = await submitConcessionPublication({
                concessionPublicationId: publication.id,
                concession,
                noticeAuthorEmail,
            });

            // Assert
            expectSuccessResult(result);
            expect(submitDraftMock).toHaveBeenCalledWith(
                publication.publicationFormId,
                noticeAuthorEmail,
                resolver,
                { onSubmitted: expect.any(Function) },
            );
            expect(awaitsPublicationConfirmationMock).toHaveBeenCalledWith(
                publication.formKey,
                { concessionLaw: concession.law },
            );
            expect(result.value).toEqual({
                outcome: "submitted",
                submissionId,
                awaitsGazetteConfirmation: true,
            });
        });

        it("marks the publication as submitting when the form reports its submission", async () => {
            // Arrange
            const publication = buildConcessionPublication({
                concessionId: concession.id,
            });
            findByIdMock.mockResolvedValue(publication);
            submitDraftMock.mockImplementation(
                async (
                    _formId: string,
                    _email: string,
                    _resolver: unknown,
                    hooks: { onSubmitted: () => Promise<void> },
                ) => {
                    await hooks.onSubmitted();
                    return submittedOutcome(createUuid());
                },
            );

            // Act
            await submitConcessionPublication({
                concessionPublicationId: publication.id,
                concession,
                noticeAuthorEmail,
            });

            // Assert
            expect(publication.status).toBe(
                ConcessionPublicationStatus.Submitting,
            );
            expect(updateMock).toHaveBeenCalledWith(publication);
        });

        it("returns the validation report when the draft fails validation at submit", async () => {
            // Arrange
            const publication = buildConcessionPublication({
                concessionId: concession.id,
            });
            findByIdMock.mockResolvedValue(publication);
            const report = { issues: [] };
            submitDraftMock.mockResolvedValue(
                success({ outcome: "validationFailed", report }),
            );

            // Act
            const result = await submitConcessionPublication({
                concessionPublicationId: publication.id,
                concession,
                noticeAuthorEmail,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: "validationFailed",
                validationReport: report,
            });
        });
    });

    describe("failure", () => {
        it("reports not found when the publication does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await submitConcessionPublication({
                concessionPublicationId: createUuid(),
                concession,
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(submitDraftMock).not.toHaveBeenCalled();
        });

        it("returns the form submission failure", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(
                buildConcessionPublication({ concessionId: concession.id }),
            );
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "publicationForm.submit.blocked",
            });
            submitDraftMock.mockResolvedValue(rejected);

            // Act
            const result = await submitConcessionPublication({
                concessionPublicationId: createUuid(),
                concession,
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(rejected);
            expect(updateMock).not.toHaveBeenCalled();
        });
    });
});

describe("submitConcessionPublicationSet", () => {
    const onSubmitted = vi.fn();

    beforeEach(() => {
        onSubmitted.mockReset();
        onSubmitted.mockResolvedValue(undefined);
    });

    function publicationsById(ids: readonly string[]) {
        const publications = new Map(
            ids.map((id) => [
                id,
                buildConcessionPublication({
                    id,
                    concessionId: concession.id,
                }),
            ]),
        );
        findByIdMock.mockImplementation(
            async (id: string) => publications.get(id) ?? null,
        );
    }

    describe("success", () => {
        it("submits every publication of the set and hands their submission ids on", async () => {
            // Arrange
            const ids = [createUuid(), createUuid()];
            publicationsById(ids);
            const submissionIds = [createUuid(), createUuid()];
            submitDraftMock
                .mockResolvedValueOnce(submittedOutcome(submissionIds[0] ?? ""))
                .mockResolvedValueOnce(
                    submittedOutcome(submissionIds[1] ?? ""),
                );
            awaitsPublicationConfirmationMock
                .mockReturnValueOnce(false)
                .mockReturnValueOnce(true);

            // Act
            const result = await submitConcessionPublicationSet({
                concessionPublicationIds: ids,
                concession,
                noticeAuthorEmail,
                onSubmitted,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: "submitted",
                submissionIds,
                awaitsGazetteConfirmation: true,
            });
            expect(onSubmitted).toHaveBeenCalledWith(submissionIds);
        });

        it("returns a validation failure without handing the set on when one publication fails validation", async () => {
            // Arrange
            const ids = [createUuid(), createUuid()];
            publicationsById(ids);
            const report = { issues: [] };
            submitDraftMock
                .mockResolvedValueOnce(submittedOutcome(createUuid()))
                .mockResolvedValueOnce(
                    success({ outcome: "validationFailed", report }),
                );

            // Act
            const result = await submitConcessionPublicationSet({
                concessionPublicationIds: ids,
                concession,
                noticeAuthorEmail,
                onSubmitted,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: "validationFailed",
                validationReport: report,
            });
            expect(onSubmitted).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("returns the failure of a publication that cannot be submitted", async () => {
            // Arrange
            const ids = [createUuid(), createUuid()];
            publicationsById(ids);
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "publicationForm.submit.blocked",
            });
            submitDraftMock
                .mockResolvedValueOnce(submittedOutcome(createUuid()))
                .mockResolvedValueOnce(rejected);

            // Act
            const result = await submitConcessionPublicationSet({
                concessionPublicationIds: ids,
                concession,
                noticeAuthorEmail,
                onSubmitted,
            });

            // Assert
            expect(result).toBe(rejected);
            expect(onSubmitted).not.toHaveBeenCalled();
        });

        it("rethrows an error raised after the set was submitted", async () => {
            // Arrange
            const ids = [createUuid()];
            publicationsById(ids);
            submitDraftMock.mockResolvedValue(submittedOutcome(createUuid()));
            const unexpected = new Error("queue unavailable");
            onSubmitted.mockRejectedValue(unexpected);

            // Act
            const submit = submitConcessionPublicationSet({
                concessionPublicationIds: ids,
                concession,
                noticeAuthorEmail,
                onSubmitted,
            });

            // Assert
            await expect(submit).rejects.toBe(unexpected);
        });
    });
});

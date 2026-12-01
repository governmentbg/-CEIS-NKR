import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { keywords } from "../../../domain/domain-keywords";
import { failureKind } from "../../../domain/result";
import { saveDraft } from "../../application/editing/save-draft";
import { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const { findByIdMock, updateIfUnchangedMock, dispatchManyMock } = vi.hoisted(
    () => ({
        findByIdMock: vi.fn(),
        updateIfUnchangedMock: vi.fn(),
        dispatchManyMock: vi.fn(),
    }),
);

vi.mock("../../infrastructure/publication-form-repository", () => ({
    publicationFormRepository: {
        findById: findByIdMock,
        updateIfUnchanged: updateIfUnchangedMock,
    },
}));
vi.mock("../../../infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("../../../infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: dispatchManyMock },
}));

const publicationFormId = "11111111-1111-7111-8111-111111111111";
const providerVersion = "1.14.0";
const formKey = TedPublicationFormKey.ConcessionNotice;
const resolver = { resolve: async () => ({}) };

function buildForm(): PublicationForm {
    const form = PublicationForm.create({
        formKey,
        kind: PublicationFormKind.EformsTed,
        providerVersion,
        answers: {
            formKey,
            providerVersion,
            values: {},
            repeatableInstances: {},
        },
    });
    if (!form.isSuccess) {
        throw new Error("Expected a valid publication form fixture.");
    }
    return form.value;
}

function answersWith(values: Record<string, string>) {
    return { formKey, providerVersion, values, repeatableInstances: {} };
}

beforeEach(() => {
    findByIdMock.mockReset();
    updateIfUnchangedMock.mockReset();
    dispatchManyMock.mockReset();
});

describe("saveDraft", () => {
    describe("failure", () => {
        it("rejects a malformed answer key without reading the form", async () => {
            // Arrange
            const answers = answersWith({ "not a valid key": "value" });

            // Act
            const result = await saveDraft(
                publicationFormId,
                answers,
                resolver,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.invalid,
            );
            expect(findByIdMock).not.toHaveBeenCalled();
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("reports a publication form that does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await saveDraft(
                publicationFormId,
                answersWith({}),
                resolver,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.notFound,
            );
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("reports the form as not editable when every attempt loses a concurrent write", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(buildForm());
            updateIfUnchangedMock.mockResolvedValue(null);

            // Act
            const result = await saveDraft(
                publicationFormId,
                answersWith({}),
                resolver,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.notEditable,
            );
            expect(findByIdMock).toHaveBeenCalledTimes(2);
            expect(dispatchManyMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("retries from a fresh read after losing a concurrent write and then persists", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(buildForm());
            updateIfUnchangedMock
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce(buildForm());

            // Act
            const result = await saveDraft(
                publicationFormId,
                answersWith({}),
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            expect(findByIdMock).toHaveBeenCalledTimes(2);
            expect(updateIfUnchangedMock).toHaveBeenCalledTimes(2);
            expect(dispatchManyMock).toHaveBeenCalledTimes(1);
        });

        it("persists the draft on the first attempt when no write conflicts", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(buildForm());
            updateIfUnchangedMock.mockResolvedValue(buildForm());

            // Act
            const result = await saveDraft(
                publicationFormId,
                answersWith({}),
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            expect(findByIdMock).toHaveBeenCalledTimes(1);
            expect(dispatchManyMock).toHaveBeenCalledTimes(1);
        });
    });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    dispatchManyMock,
    findFormByIdMock,
    getProviderForFormKeyMock,
    loggerErrorMock,
    updateIfUnchangedMock,
} = vi.hoisted(() => ({
    dispatchManyMock: vi.fn(),
    findFormByIdMock: vi.fn(),
    getProviderForFormKeyMock: vi.fn(),
    loggerErrorMock: vi.fn(),
    updateIfUnchangedMock: vi.fn(),
}));

vi.mock("../../application/providers/provider-registry", () => ({
    getProviderForFormKey: getProviderForFormKeyMock,
}));

vi.mock("../../infrastructure/publication-form-repository", () => ({
    publicationFormRepository: {
        findById: findFormByIdMock,
        updateIfUnchanged: updateIfUnchangedMock,
    },
}));

vi.mock("../../../infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

vi.mock("../../../infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: dispatchManyMock },
}));

vi.mock("../../../infrastructure/logging", () => ({
    logger: { error: loggerErrorMock },
}));

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { keywords } from "../../../domain/domain-keywords";
import { failureKind } from "../../../domain/result";
import type { PublicationFormProvider } from "../../application/providers/publication-form-provider";
import {
    validateAnswersWithProvider,
    validateDraft,
} from "../../application/submission/validate-draft";
import type {
    PublicationFormAnswers,
    PublicationFormValidationReport,
} from "../../domain";
import { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";

const formKey = "bg:bgp001";
const providerVersion = "v1";
const publicationFormId = "01970000-0000-7000-8000-000000000031";

const answers: PublicationFormAnswers = {
    formKey,
    providerVersion,
    values: { "concessionName#0": "Pristanishte Varna" },
    repeatableInstances: {},
};

const passingReport: PublicationFormValidationReport = {
    passed: true,
    issues: [],
    checkedAt: "2026-10-14T08:00:00.000Z",
};

function draftForm(): PublicationForm {
    return new PublicationForm({
        id: publicationFormId,
        formKey,
        kind: PublicationFormKind.BgNational,
        providerVersion,
        status: PublicationFormStatus.Draft,
        answers,
        exportedDocumentId: null,
        correctedNoticeVersionIdentifier: null,
        isMigrated: false,
        updatedAt: new Date("2026-10-14T07:00:00.000Z"),
    });
}

function providerValidatingWith(
    validate: PublicationFormProvider["validate"],
): PublicationFormProvider {
    return {
        kind: PublicationFormKind.BgNational,
        formKeyPrefix: "bg:",
        listForms: vi.fn(),
        compileSchema: vi.fn(),
        validate,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("validateDraft", () => {
    describe("success", () => {
        it("returns the passing report without dispatching when the form changed during validation", async () => {
            // Arrange
            const form = draftForm();
            const validate = vi.fn().mockResolvedValue(passingReport);
            findFormByIdMock.mockResolvedValue(form);
            getProviderForFormKeyMock.mockReturnValue(
                providerValidatingWith(validate),
            );
            updateIfUnchangedMock.mockResolvedValue(null);

            // Act
            const result = await validateDraft(publicationFormId);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(passingReport);
            expect(validate).toHaveBeenCalledWith(answers, {
                readOnlyRelease: { nodeIds: new Set(), sectionIds: new Set() },
            });
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(form);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(dispatchManyMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("rejects a form that does not exist", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(null);

            // Act
            const result = await validateDraft(publicationFormId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error).toMatchObject({
                messageKeyword: keywords.publicationForms.errors.notFound,
                resource: "publicationForm",
            });
            expect(findFormByIdMock).toHaveBeenCalledWith(publicationFormId);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });
    });
});

describe("validateAnswersWithProvider", () => {
    describe("failure", () => {
        it("rejects a form whose key no provider serves", async () => {
            // Arrange
            getProviderForFormKeyMock.mockReturnValue(null);

            // Act
            const result = await validateAnswersWithProvider(
                draftForm(),
                answers,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.unknownForm,
            );
            expect(getProviderForFormKeyMock).toHaveBeenCalledWith(formKey);
        });

        it("reports a provider validation error as a validation service failure", async () => {
            // Arrange
            const providerError = new Error("Validation service unavailable.");
            getProviderForFormKeyMock.mockReturnValue(
                providerValidatingWith(
                    vi.fn().mockRejectedValue(providerError),
                ),
            );

            // Act
            const result = await validateAnswersWithProvider(
                draftForm(),
                answers,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.validationServiceError,
            );
            expect(loggerErrorMock).toHaveBeenCalledWith(
                providerError,
                expect.any(String),
                { publicationFormId, formKey },
            );
        });
    });
});

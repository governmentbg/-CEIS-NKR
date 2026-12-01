import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/publication-forms-shared/infrastructure/publication-form-read-only-repository",
    () => ({
        publicationFormReadOnlyRepository: { findById: vi.fn() },
    }),
);
vi.mock(
    "@/building-blocks/publication-forms-shared/application/providers/provider-registry",
    () => ({ getProviderForFormKey: vi.fn() }),
);
vi.mock(
    "@/building-blocks/publication-forms-shared/application/editing/create-form",
    () => ({ createForm: vi.fn() }),
);

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { str } from "../../../application/localization";
import { failure, failureKind, success } from "../../../domain/result";
import {
    createCorrigendumForm,
    prepareCorrigendumForm,
    prepareCorrigendumFormWithoutPredecessor,
} from "../../application/editing/create-corrigendum-form";
import { createForm } from "../../application/editing/create-form";
import { getProviderForFormKey } from "../../application/providers/provider-registry";
import type { PublicationFormProvider } from "../../application/providers/publication-form-provider";
import { PublicationFormStatus } from "../../domain";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import {
    type PublicationFormView,
    publicationFormReadOnlyRepository,
} from "../../infrastructure/publication-form-read-only-repository";

const findById = vi.mocked(publicationFormReadOnlyRepository.findById);
const createFormMock = vi.mocked(createForm);
const getProviderForFormKeyMock = vi.mocked(getProviderForFormKey);

const previousPublicationFormId = "previous-form-1";
const formKey = "ted:cn-19";
const corrigendum = { changedNoticeVersionIdentifier: "notice-1-01" };

function sourceForm(status: PublicationFormStatus): PublicationFormView {
    return {
        id: previousPublicationFormId,
        formKey,
        kind: PublicationFormKind.EformsTed,
        providerVersion: "1.14.0",
        status,
        answers: {
            formKey,
            providerVersion: "1.14.0",
            values: { "BT-21-Procedure#0": "Concession" },
            repeatableInstances: { "GR-Lot#0": 1 },
        },
        exportedDocumentId: null,
        isMigrated: false,
    };
}

beforeEach(() => {
    findById.mockReset();
    createFormMock.mockReset();
    getProviderForFormKeyMock.mockReset();
});

describe("prepareCorrigendumForm", () => {
    describe("success", () => {
        it("clones the published source's answers, overlays the provider's change values, and carries the corrected reference without writing", async () => {
            // Arrange
            const source = sourceForm(PublicationFormStatus.Published);
            findById.mockResolvedValue(source);
            const changeValues = {
                "BT-758-notice#0": "notice-1-01",
                "BT-140-notice#0": "cor-buy",
            };
            const buildCorrigendumChangeAnswers = vi
                .fn()
                .mockReturnValue(changeValues);
            getProviderForFormKeyMock.mockReturnValue({
                buildCorrigendumChangeAnswers,
            } as unknown as PublicationFormProvider);

            // Act
            const result = await prepareCorrigendumForm({
                previousPublicationFormId,
                corrigendum,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                formKey,
                initialAnswers: {
                    values: { ...source.answers.values, ...changeValues },
                    repeatableInstances: source.answers.repeatableInstances,
                },
                correctedNoticeVersionIdentifier:
                    corrigendum.changedNoticeVersionIdentifier,
            });
            expect(buildCorrigendumChangeAnswers).toHaveBeenCalledWith(
                formKey,
                corrigendum,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("keeps the previous values when the provider has no change answers for the corrigendum", async () => {
            // Arrange
            const source = sourceForm(PublicationFormStatus.Published);
            findById.mockResolvedValue(source);
            getProviderForFormKeyMock.mockReturnValue(null);

            // Act
            const result = await prepareCorrigendumForm({
                previousPublicationFormId,
                corrigendum,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.initialAnswers.values).toEqual(
                source.answers.values,
            );
        });
    });

    describe("failure", () => {
        it("reports a source publication form that does not exist", async () => {
            // Arrange
            findById.mockResolvedValue(null);

            // Act
            const result = await prepareCorrigendumForm({
                previousPublicationFormId,
                corrigendum,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.notFound,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("rejects a source publication form that is not published", async () => {
            // Arrange
            findById.mockResolvedValue(sourceForm(PublicationFormStatus.Draft));

            // Act
            const result = await prepareCorrigendumForm({
                previousPublicationFormId,
                corrigendum,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.corrigendumSourceNotPublished,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });
    });
});

describe("prepareCorrigendumFormWithoutPredecessor", () => {
    describe("success", () => {
        it("starts from the provider's seeded answers with the change values over them, referring to the legacy notice, without reading or writing", () => {
            // Arrange
            const legacyCorrigendum = {
                changedNoticeVersionIdentifier: "2025/S 123-456789",
            };
            const seededAnswers = {
                values: {
                    "OPT-300-Procedure-Buyer#0": "ORG-0001",
                    "BT-758-notice#0": "",
                },
                repeatableInstances: { "GR-Lot#0": 1 },
            };
            const changeValues = {
                "BT-758-notice#0":
                    legacyCorrigendum.changedNoticeVersionIdentifier,
            };
            const buildInitialAnswers = vi.fn().mockReturnValue(seededAnswers);
            const buildCorrigendumChangeAnswers = vi
                .fn()
                .mockReturnValue(changeValues);
            getProviderForFormKeyMock.mockReturnValue({
                buildInitialAnswers,
                buildCorrigendumChangeAnswers,
            } as unknown as PublicationFormProvider);

            // Act
            const prepared = prepareCorrigendumFormWithoutPredecessor({
                formKey,
                corrigendum: legacyCorrigendum,
            });

            // Assert
            expect(prepared).toEqual({
                formKey,
                initialAnswers: {
                    values: {
                        "OPT-300-Procedure-Buyer#0": "ORG-0001",
                        ...changeValues,
                    },
                    repeatableInstances: seededAnswers.repeatableInstances,
                },
                correctedNoticeVersionIdentifier:
                    legacyCorrigendum.changedNoticeVersionIdentifier,
            });
            expect(buildInitialAnswers).toHaveBeenCalledWith(formKey, {});
            expect(buildCorrigendumChangeAnswers).toHaveBeenCalledWith(
                formKey,
                legacyCorrigendum,
            );
            expect(findById).not.toHaveBeenCalled();
            expect(createFormMock).not.toHaveBeenCalled();
        });
    });
});

describe("createCorrigendumForm", () => {
    describe("failure", () => {
        it("returns the form creation failure without reporting a new form", async () => {
            // Arrange
            const prepared = {
                formKey,
                initialAnswers: { values: {}, repeatableInstances: {} },
                correctedNoticeVersionIdentifier:
                    corrigendum.changedNoticeVersionIdentifier,
            };
            const creationFailure = failure({
                kind: failureKind.validation,
                messageKeyword: str.publicationForms.errors.invalid,
            });
            createFormMock.mockResolvedValue(creationFailure);

            // Act
            const result = await createCorrigendumForm(prepared);

            // Assert
            expect(result).toBe(creationFailure);
        });
    });

    describe("success", () => {
        it("persists the prepared answers with the corrected reference kept off the public create input", async () => {
            // Arrange
            const source = sourceForm(PublicationFormStatus.Published);
            const prepared = {
                formKey,
                initialAnswers: {
                    values: source.answers.values,
                    repeatableInstances: source.answers.repeatableInstances,
                },
                correctedNoticeVersionIdentifier:
                    corrigendum.changedNoticeVersionIdentifier,
            };
            createFormMock.mockResolvedValue(success({ formId: "new-form-1" }));

            // Act
            const result = await createCorrigendumForm(prepared);

            // Assert
            expectSuccessResult(result);
            expect(result.value.formId).toBe("new-form-1");
            expect(result.value.formKey).toBe(formKey);
            expect(createFormMock).toHaveBeenCalledWith(
                {
                    formKey,
                    initialAnswers: prepared.initialAnswers,
                },
                {
                    correctedNoticeVersionIdentifier:
                        corrigendum.changedNoticeVersionIdentifier,
                },
            );
        });
    });
});

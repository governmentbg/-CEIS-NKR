import { beforeEach, describe, expect, it, vi } from "vitest";

const { createMock, getProviderForFormKeyMock } = vi.hoisted(() => ({
    createMock: vi.fn(),
    getProviderForFormKeyMock: vi.fn(),
}));

vi.mock("../../infrastructure/publication-form-repository", () => ({
    publicationFormRepository: { create: createMock },
}));

vi.mock("../../application/providers/provider-registry", () => ({
    getProviderForFormKey: getProviderForFormKeyMock,
}));

vi.mock("../../../infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { keywords } from "../../../domain/domain-keywords";
import { failureKind } from "../../../domain/result";
import { createForm } from "../../application/editing/create-form";
import type { PublicationFormProvider } from "../../application/providers/publication-form-provider";
import type {
    PublicationFormAnswers,
    PublicationFormInitialAnswers,
} from "../../domain";
import type { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";

const formKey = "ted:can-modif-40";
const providerVersion = "1.14.0";

const previousNoticeAnswers: PublicationFormAnswers = {
    formKey: "ted:can-32",
    providerVersion,
    values: {
        "BT-22-Procedure#0": "PC23-445",
        "BT-500-Organization-Company#0.0": "Старо име на концедента",
        "BT-500-Organization-Company#0.3": "Доставчик ЕООД",
    },
    repeatableInstances: { "GR-Organisations#0": 4 },
};

// What the provider keeps of the previous notice, and what it seeds afresh: the
// concedent's name is in both, and the seed's is the current one.
const carriedOver: PublicationFormInitialAnswers = {
    values: {
        "BT-22-Procedure#0": "PC23-445",
        "BT-500-Organization-Company#0.0": "Старо име на концедента",
        "BT-500-Organization-Company#0.3": "Доставчик ЕООД",
    },
    repeatableInstances: { "GR-Organisations#0": 4 },
};

const seeded: PublicationFormInitialAnswers = {
    values: {
        "BT-500-Organization-Company#0.0": "Ново име на концедента",
        "OPT-300-Procedure-Buyer#0.0": "ORG-0001",
    },
    repeatableInstances: {
        "GR-Organisations#0": 3,
        "GR-ContractModification#0": 1,
    },
};

function provider(
    overrides: Partial<PublicationFormProvider> = {},
): PublicationFormProvider {
    return {
        kind: PublicationFormKind.EformsTed,
        formKeyPrefix: "ted:",
        listForms: vi.fn().mockResolvedValue([
            {
                formKey,
                kind: PublicationFormKind.EformsTed,
                providerVersion,
                title: "Contract modification notice",
            },
        ]),
        compileSchema: vi.fn(),
        validate: vi.fn(),
        buildInitialAnswers: vi.fn().mockReturnValue(seeded),
        buildCarriedOverAnswers: vi.fn().mockReturnValue(carriedOver),
        ...overrides,
    };
}

function createdForm(): PublicationForm {
    const form = createMock.mock.calls[0]?.[0] as PublicationForm | undefined;
    if (!form) {
        throw new Error("Expected the form to be persisted.");
    }

    return form;
}

beforeEach(() => {
    createMock.mockReset();
    getProviderForFormKeyMock.mockReset();
});

describe("createForm", () => {
    describe("failure", () => {
        it("rejects a form key that no provider serves", async () => {
            // Arrange
            getProviderForFormKeyMock.mockReturnValue(undefined);

            // Act
            const result = await createForm({ formKey });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.unknownForm,
            );
            expect(createMock).not.toHaveBeenCalled();
        });

        it("rejects a form key missing from the provider catalogue", async () => {
            // Arrange
            getProviderForFormKeyMock.mockReturnValue(
                provider({ listForms: vi.fn().mockResolvedValue([]) }),
            );

            // Act
            const result = await createForm({ formKey });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.unknownForm,
            );
            expect(createMock).not.toHaveBeenCalled();
        });

        it("rejects a version other than the one the provider currently advertises", async () => {
            // Arrange
            const outdatedVersion = "1.13.0";
            getProviderForFormKeyMock.mockReturnValue(provider());

            // Act
            const result = await createForm({
                formKey,
                providerVersion: outdatedVersion,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.invalid,
            );
            expect(createMock).not.toHaveBeenCalled();
        });

        it("returns the domain validation failure for a blank provider version without persisting", async () => {
            // Arrange
            const blankVersion = "";
            getProviderForFormKeyMock.mockReturnValue(
                provider({
                    listForms: vi.fn().mockResolvedValue([
                        {
                            formKey,
                            kind: PublicationFormKind.EformsTed,
                            providerVersion: blankVersion,
                            title: "Contract modification notice",
                        },
                    ]),
                }),
            );

            // Act
            const result = await createForm({
                formKey,
                providerVersion: blankVersion,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["providerVersion"]],
            });
            expect(createMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("lays the seed over the answers carried from the previous notice and floors the row counts", async () => {
            // Arrange
            const eforms = provider();
            getProviderForFormKeyMock.mockReturnValue(eforms);

            // Act
            const result = await createForm({
                formKey,
                seed: {},
                previousNoticeAnswers,
            });

            // Assert
            expectSuccessResult(result);
            expect(eforms.buildCarriedOverAnswers).toHaveBeenCalledWith(
                formKey,
                providerVersion,
                previousNoticeAnswers,
            );
            const { answers } = createdForm();
            expect(answers.values).toEqual({
                "BT-22-Procedure#0": "PC23-445",
                "BT-500-Organization-Company#0.0": "Ново име на концедента",
                "BT-500-Organization-Company#0.3": "Доставчик ЕООД",
                "OPT-300-Procedure-Buyer#0.0": "ORG-0001",
            });
            expect(answers.repeatableInstances).toEqual({
                "GR-Organisations#0": 4,
                "GR-ContractModification#0": 1,
            });
        });

        it("starts from the seed alone when no previous notice is given", async () => {
            // Arrange
            const eforms = provider();
            getProviderForFormKeyMock.mockReturnValue(eforms);

            // Act
            const result = await createForm({ formKey, seed: {} });

            // Assert
            expectSuccessResult(result);
            expect(eforms.buildCarriedOverAnswers).not.toHaveBeenCalled();
            const { answers } = createdForm();
            expect(answers.values).toEqual(seeded.values);
            expect(answers.repeatableInstances).toEqual(
                seeded.repeatableInstances,
            );
        });

        it("starts from the carried answers alone when no seed is given", async () => {
            // Arrange
            const eforms = provider();
            getProviderForFormKeyMock.mockReturnValue(eforms);

            // Act
            const result = await createForm({ formKey, previousNoticeAnswers });

            // Assert
            expectSuccessResult(result);
            expect(eforms.buildInitialAnswers).not.toHaveBeenCalled();
            const { answers } = createdForm();
            expect(answers.values).toEqual(carriedOver.values);
            expect(answers.repeatableInstances).toEqual(
                carriedOver.repeatableInstances,
            );
        });

        it("ignores the previous notice for a provider that carries nothing over", async () => {
            // Arrange
            getProviderForFormKeyMock.mockReturnValue(
                provider({ buildCarriedOverAnswers: undefined }),
            );

            // Act
            const result = await createForm({
                formKey,
                seed: {},
                previousNoticeAnswers,
            });

            // Assert
            expectSuccessResult(result);
            const { answers } = createdForm();
            expect(answers.values).toEqual(seeded.values);
            expect(answers.repeatableInstances).toEqual(
                seeded.repeatableInstances,
            );
        });
    });
});

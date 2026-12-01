import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { keywords } from "../../../domain/domain-keywords";
import { failure, failureKind } from "../../../domain/result";
import { buildVisualModel } from "../../application/editing/build-visual-model";
import { getFormForEditing } from "../../application/editing/get-form-for-filling";
import type { PublicationFormVisualModel } from "../../domain";
import { PublicationFormStatus } from "../../domain";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";

vi.mock("../../infrastructure/publication-form-read-only-repository", () => ({
    publicationFormReadOnlyRepository: { findById: vi.fn() },
}));
vi.mock("../../application/editing/build-visual-model", () => ({
    buildVisualModel: vi.fn(),
}));

const findById = vi.mocked(publicationFormReadOnlyRepository.findById);
const buildVisualModelMock = vi.mocked(buildVisualModel);

const publicationFormId = "form-1";
const formKey = "ted:cn-19";
const providerVersion = "1.14.0";

function formView() {
    return {
        id: publicationFormId,
        formKey,
        kind: PublicationFormKind.EformsTed,
        providerVersion,
        status: PublicationFormStatus.Draft,
        answers: {
            formKey,
            providerVersion,
            values: { "BT-21-Procedure#0": "Concession" },
            repeatableInstances: {},
        },
        exportedDocumentId: null,
        isMigrated: false,
    };
}

beforeEach(() => {
    findById.mockReset();
    buildVisualModelMock.mockReset();
});

describe("getFormForEditing", () => {
    describe("failure", () => {
        it("reports a publication form that does not exist", async () => {
            // Arrange
            findById.mockResolvedValue(null);

            // Act
            const result = await getFormForEditing(publicationFormId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.notFound,
            );
            expect(buildVisualModelMock).not.toHaveBeenCalled();
        });

        it("reports a migrated form as not found without rendering it", async () => {
            // Arrange
            findById.mockResolvedValue({ ...formView(), isMigrated: true });

            // Act
            const result = await getFormForEditing(publicationFormId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(buildVisualModelMock).not.toHaveBeenCalled();
        });

        it("returns the visual model failure when the form cannot be rendered", async () => {
            // Arrange
            const view = formView();
            const modelFailure = failure({
                kind: failureKind.validation,
                messageKeyword: keywords.publicationForms.errors.invalid,
                resource: formKey,
            });
            findById.mockResolvedValue(view);
            buildVisualModelMock.mockResolvedValue(modelFailure);

            // Act
            const result = await getFormForEditing(publicationFormId);

            // Assert
            expect(result).toBe(modelFailure);
        });
    });

    describe("success", () => {
        it("returns the visual model together with the form status", async () => {
            // Arrange
            const view = formView();
            const model = {
                readOnlyNodeKeys: [],
            } as unknown as PublicationFormVisualModel;
            findById.mockResolvedValue(view);
            buildVisualModelMock.mockResolvedValue({
                isSuccess: true,
                value: model,
            } as Awaited<ReturnType<typeof buildVisualModel>>);

            // Act
            const result = await getFormForEditing(publicationFormId);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                model,
                status: PublicationFormStatus.Draft,
            });
            expect(buildVisualModelMock).toHaveBeenCalledWith(
                formKey,
                providerVersion,
                view.answers,
                undefined,
            );
        });

        it.each([
            PublicationFormStatus.Draft,
            PublicationFormStatus.ReadyToSubmit,
            PublicationFormStatus.PublicationFailed,
        ])(
            "binds a %s form's answers live through the resolver",
            async (status) => {
                // Arrange
                const view = { ...formView(), status };
                const resolver = { resolve: vi.fn() };
                findById.mockResolvedValue(view);
                buildVisualModelMock.mockResolvedValue({
                    isSuccess: true,
                    value: {} as PublicationFormVisualModel,
                });

                // Act
                await getFormForEditing(publicationFormId, resolver);

                // Assert
                expect(buildVisualModelMock).toHaveBeenCalledWith(
                    formKey,
                    providerVersion,
                    view.answers,
                    resolver,
                );
            },
        );

        it.each(
            Object.values(PublicationFormStatus).filter(
                (status) =>
                    status !== PublicationFormStatus.Draft &&
                    status !== PublicationFormStatus.ReadyToSubmit &&
                    status !== PublicationFormStatus.PublicationFailed,
            ),
        )(
            "shows a %s form with its stored answers rather than the live record",
            async (status) => {
                // Arrange
                const view = { ...formView(), status };
                const resolver = { resolve: vi.fn() };
                findById.mockResolvedValue(view);
                buildVisualModelMock.mockResolvedValue({
                    isSuccess: true,
                    value: {} as PublicationFormVisualModel,
                });

                // Act
                await getFormForEditing(publicationFormId, resolver);

                // Assert
                expect(buildVisualModelMock).toHaveBeenCalledWith(
                    formKey,
                    providerVersion,
                    view.answers,
                    undefined,
                );
                expect(resolver.resolve).not.toHaveBeenCalled();
            },
        );
    });
});

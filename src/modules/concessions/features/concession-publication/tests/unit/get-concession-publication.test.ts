import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { buildConcession } from "./concession-publication-fixtures";

const {
    getConcessionMock,
    findLinkMock,
    getFormForEditingMock,
    createConcessionBindingResolverMock,
} = vi.hoisted(() => ({
    getConcessionMock: vi.fn(),
    findLinkMock: vi.fn(),
    getFormForEditingMock: vi.fn(),
    createConcessionBindingResolverMock: vi.fn(),
}));

vi.mock("@/modules/concessions/features/concession", () => ({
    getConcession: getConcessionMock,
}));

vi.mock(
    "../../infrastructure/concession-publication-read-only-repository",
    () => ({
        concessionPublicationReadOnlyRepository: { findById: findLinkMock },
    }),
);

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: { getFormForEditing: getFormForEditingMock },
}));

vi.mock("../../application/concession-binding-resolver", () => ({
    createConcessionBindingResolver: createConcessionBindingResolverMock,
}));

const { getConcessionPublicationView } = await import(
    "../../application/get-concession-publication/get-concession-publication"
);

const resolver = { resolve: vi.fn() };
const concession = buildConcession();
const concessionPublicationId = createUuid();
const publicationFormId = createUuid();
const ownLink = {
    id: concessionPublicationId,
    concessionId: concession.id,
    publicationFormId,
    formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
    publicationNumber: "2026-000001",
};
const editingForm = {
    status: PublicationFormStatus.Draft,
    model: { sections: [] },
};

beforeEach(() => {
    vi.clearAllMocks();
    createConcessionBindingResolverMock.mockReturnValue(resolver);
    getConcessionMock.mockResolvedValue(concession);
    findLinkMock.mockResolvedValue(ownLink);
    getFormForEditingMock.mockResolvedValue(success(editingForm));
});

describe("getConcessionPublicationView", () => {
    describe("success", () => {
        it("returns the concession with its own publication's editing view", async () => {
            // Arrange
            const expectedView = {
                id: concession.id,
                concedentOrganizationId: concession.concedentOrganizationId,
                concessionName: concession.concessionName,
                status: concession.status,
                law: concession.law,
            };

            // Act
            const result = await getConcessionPublicationView(
                concession.id,
                concessionPublicationId,
            );

            // Assert
            expectSuccessResult(result);
            expect(createConcessionBindingResolverMock).toHaveBeenCalledWith(
                concession,
            );
            expect(getFormForEditingMock).toHaveBeenCalledWith(
                publicationFormId,
                resolver,
            );
            expect(result.value).toEqual({
                concession: expectedView,
                publication: {
                    concessionPublicationId,
                    formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
                    status: PublicationFormStatus.Draft,
                    model: editingForm.model,
                    publicationNumber: "2026-000001",
                },
            });
        });

        it("binds an amendment's view of its original's publication against the original concession", async () => {
            // Arrange
            const originalConcession = buildConcession();
            const amendment = buildConcession({
                amendmentOfConcessionId: originalConcession.id,
            });
            getConcessionMock.mockImplementation(async (id: string) =>
                id === amendment.id ? amendment : originalConcession,
            );
            findLinkMock.mockResolvedValue({
                ...ownLink,
                concessionId: originalConcession.id,
            });

            // Act
            const result = await getConcessionPublicationView(
                amendment.id,
                concessionPublicationId,
            );

            // Assert
            expectSuccessResult(result);
            expect(createConcessionBindingResolverMock).toHaveBeenCalledWith(
                originalConcession,
            );
            expect(result.value.publication?.concessionPublicationId).toBe(
                concessionPublicationId,
            );
        });

        it("returns no publication when the link belongs to neither the concession nor its original", async () => {
            // Arrange
            findLinkMock.mockResolvedValue({
                ...ownLink,
                concessionId: createUuid(),
            });

            // Act
            const result = await getConcessionPublicationView(
                concession.id,
                concessionPublicationId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.publication).toBeNull();
            expect(getFormForEditingMock).not.toHaveBeenCalled();
        });

        it("returns no publication when the original concession of the link no longer exists", async () => {
            // Arrange
            const amendment = buildConcession({
                amendmentOfConcessionId: createUuid(),
            });
            getConcessionMock.mockImplementation(async (id: string) =>
                id === amendment.id ? amendment : null,
            );
            findLinkMock.mockResolvedValue({
                ...ownLink,
                concessionId: amendment.amendmentOfConcessionId,
            });

            // Act
            const result = await getConcessionPublicationView(
                amendment.id,
                concessionPublicationId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.publication).toBeNull();
            expect(getFormForEditingMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("reports not found when the concession does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await getConcessionPublicationView(
                concession.id,
                concessionPublicationId,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(findLinkMock).not.toHaveBeenCalled();
        });

        it("returns the editing failure of the publication form", async () => {
            // Arrange
            const editingFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: "publicationForm.missing",
            });
            getFormForEditingMock.mockResolvedValue(editingFailure);

            // Act
            const result = await getConcessionPublicationView(
                concession.id,
                concessionPublicationId,
            );

            // Assert
            expect(result).toBe(editingFailure);
        });
    });
});

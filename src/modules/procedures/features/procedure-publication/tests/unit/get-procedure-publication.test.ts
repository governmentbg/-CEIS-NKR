import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    getProcedureMock,
    findByProcedureIdMock,
    findByIdMock,
    getFormForEditingMock,
    bindingResolverMock,
    createBindingResolverMock,
} = vi.hoisted(() => {
    const bindingResolver = { resolve: async () => ({}) };

    return {
        getProcedureMock: vi.fn(),
        findByProcedureIdMock: vi.fn(),
        findByIdMock: vi.fn(),
        getFormForEditingMock: vi.fn(),
        bindingResolverMock: bindingResolver,
        createBindingResolverMock: vi.fn(() => bindingResolver),
    };
});

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));
vi.mock(
    "../../infrastructure/procedure-publication-read-only-repository",
    () => ({
        procedurePublicationReadOnlyRepository: {
            findByProcedureId: findByProcedureIdMock,
            findById: findByIdMock,
        },
    }),
);
vi.mock("../../application/procedure-binding-resolver", () => ({
    createProcedureBindingResolver: createBindingResolverMock,
}));
vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: {
        getFormForEditing: getFormForEditingMock,
    },
}));

const { getProcedurePublicationView } = await import(
    "../../application/get-procedure-publication"
);

const procedureId = createUuid();
const originalProcedureId = createUuid();
const publicationFormId = createUuid();
const procedurePublicationId = createUuid();
const publicationNumber = "2026-CN-0001";
const visualModel = { pages: [] };

function ownProcedure() {
    return {
        id: procedureId,
        concedentOrganizationId: createUuid(),
        concessionName: "Own concession",
        status: "DRAFT",
        isAboveEuropeanThreshold: false,
        isAmendment: false,
        publicationOwningProcedureId: procedureId,
    };
}

function amendmentProcedure() {
    return {
        ...ownProcedure(),
        isAmendment: true,
        publicationOwningProcedureId: originalProcedureId,
    };
}

function publicationLink(procedureOwnerId: string) {
    return {
        id: procedurePublicationId,
        procedureId: procedureOwnerId,
        publicationFormId,
        publicationNumber,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue(ownProcedure());
    findByProcedureIdMock.mockResolvedValue(null);
    findByIdMock.mockResolvedValue(null);
    getFormForEditingMock.mockResolvedValue(
        success({ status: PublicationFormStatus.Draft, model: visualModel }),
    );
});

describe("getProcedurePublicationView", () => {
    describe("failure", () => {
        it("returns a not-found failure for an unknown procedure", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await getProcedurePublicationView(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(findByProcedureIdMock).not.toHaveBeenCalled();
        });

        it("returns the form-editing failure when the publication form cannot be read", async () => {
            // Arrange
            const editingFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            findByProcedureIdMock.mockResolvedValue(
                publicationLink(procedureId),
            );
            getFormForEditingMock.mockResolvedValue(editingFailure);

            // Act
            const result = await getProcedurePublicationView(procedureId);

            // Assert
            expect(result).toBe(editingFailure);
        });
    });

    describe("success", () => {
        it("binds the procedure's live values into its own draft publication", async () => {
            // Arrange
            findByProcedureIdMock.mockResolvedValue(
                publicationLink(procedureId),
            );

            // Act
            const result = await getProcedurePublicationView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publication).toEqual({
                procedurePublicationId,
                status: PublicationFormStatus.Draft,
                model: visualModel,
                publicationNumber,
            });
            expect(getFormForEditingMock).toHaveBeenCalledWith(
                publicationFormId,
                bindingResolverMock,
            );
        });

        it("renders an amendment's read-only published notice verbatim without binding live values", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(amendmentProcedure());
            findByProcedureIdMock.mockResolvedValue(
                publicationLink(originalProcedureId),
            );

            // Act
            const result = await getProcedurePublicationView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(findByProcedureIdMock).toHaveBeenCalledWith(
                originalProcedureId,
            );
            expect(getFormForEditingMock).toHaveBeenCalledWith(
                publicationFormId,
                undefined,
            );
            expect(result.value.publication?.procedurePublicationId).toBe(
                procedurePublicationId,
            );
        });

        it("returns no publication when the procedure has none yet", async () => {
            // Arrange
            findByProcedureIdMock.mockResolvedValue(null);

            // Act
            const result = await getProcedurePublicationView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publication).toBeNull();
            expect(result.value.canCreatePublication).toBe(true);
            expect(getFormForEditingMock).not.toHaveBeenCalled();
        });

        it("returns false for creating a notice for a migrated completed procedure without a publication", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue({
                ...ownProcedure(),
                status: "COMPLETED",
                isMigrated: true,
            });

            // Act
            const result = await getProcedurePublicationView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publication).toBeNull();
            expect(result.value.canCreatePublication).toBe(false);
            expect(result.value.procedure.isMigrated).toBe(true);
        });

        it("shows a requested publication that belongs to the amendment's original", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(amendmentProcedure());
            findByIdMock.mockResolvedValue(
                publicationLink(originalProcedureId),
            );

            // Act
            const result = await getProcedurePublicationView(
                procedureId,
                procedurePublicationId,
            );

            // Assert
            expectSuccessResult(result);
            expect(findByIdMock).toHaveBeenCalledWith(procedurePublicationId);
            expect(result.value.publication?.publicationNumber).toBe(
                publicationNumber,
            );
            expect(getFormForEditingMock).toHaveBeenCalledWith(
                publicationFormId,
                undefined,
            );
        });

        it("returns no publication when the requested one belongs to another procedure", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(publicationLink(createUuid()));

            // Act
            const result = await getProcedurePublicationView(
                procedureId,
                procedurePublicationId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.publication).toBeNull();
            expect(getFormForEditingMock).not.toHaveBeenCalled();
        });

        it("returns no publication when the requested one does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await getProcedurePublicationView(
                procedureId,
                procedurePublicationId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.publication).toBeNull();
            expect(getFormForEditingMock).not.toHaveBeenCalled();
        });
    });
});

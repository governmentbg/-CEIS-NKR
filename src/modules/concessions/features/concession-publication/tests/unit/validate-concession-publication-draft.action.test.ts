import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    canManageConcessionMock,
    loadPublicationForActionMock,
    validateDraftMock,
    createConcessionBindingResolverMock,
} = vi.hoisted(() => ({
    canManageConcessionMock: vi.fn(),
    loadPublicationForActionMock: vi.fn(),
    validateDraftMock: vi.fn(),
    createConcessionBindingResolverMock: vi.fn(),
}));

vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: {
        canManageConcession: canManageConcessionMock,
    },
}));

vi.mock("@/building-blocks/publication-forms-shared", () => ({
    publicationFormService: { validateDraft: validateDraftMock },
}));

vi.mock("../../application/load-publication-for-action", () => ({
    loadPublicationForAction: loadPublicationForActionMock,
}));

vi.mock("../../application/concession-binding-resolver", () => ({
    createConcessionBindingResolver: createConcessionBindingResolverMock,
}));

const { validateConcessionPublicationDraftAction } = await import(
    "../../application/validate-concession-publication-draft/validate-concession-publication-draft.action"
);

const concessionPublicationId = createUuid();
const publicationFormId = createUuid();
const concession = { id: createUuid() };
const resolver = { resolve: vi.fn() };

beforeEach(() => {
    vi.clearAllMocks();
    createConcessionBindingResolverMock.mockReturnValue(resolver);
});

describe("validateConcessionPublicationDraftAction", () => {
    describe("success", () => {
        it("validates the draft of the publication form against its concession", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue({
                concession,
                publicationFormId,
            });
            canManageConcessionMock.mockResolvedValue(undefined);
            const report = success({ issues: [] });
            validateDraftMock.mockResolvedValue(report);

            // Act
            const result = await validateConcessionPublicationDraftAction({
                concessionPublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageConcessionMock).toHaveBeenCalledWith(concession);
            expect(createConcessionBindingResolverMock).toHaveBeenCalledWith(
                concession,
            );
            expect(validateDraftMock).toHaveBeenCalledWith(
                publicationFormId,
                resolver,
            );
            expect(result).toBe(report);
        });
    });

    describe("failure", () => {
        it("rejects a malformed publication id before loading the publication", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await validateConcessionPublicationDraftAction({
                concessionPublicationId: malformedId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(loadPublicationForActionMock).not.toHaveBeenCalled();
            expect(validateDraftMock).not.toHaveBeenCalled();
        });

        it("reports not found when the publication does not exist", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result = await validateConcessionPublicationDraftAction({
                concessionPublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(validateDraftMock).not.toHaveBeenCalled();
        });
    });
});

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
    saveDraftMock,
    createConcessionBindingResolverMock,
} = vi.hoisted(() => ({
    canManageConcessionMock: vi.fn(),
    loadPublicationForActionMock: vi.fn(),
    saveDraftMock: vi.fn(),
    createConcessionBindingResolverMock: vi.fn(),
}));

vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: {
        canManageConcession: canManageConcessionMock,
    },
}));

vi.mock("@/building-blocks/publication-forms-shared", () => ({
    publicationFormService: { saveDraft: saveDraftMock },
}));

vi.mock("../../application/load-publication-for-action", () => ({
    loadPublicationForAction: loadPublicationForActionMock,
}));

vi.mock("../../application/concession-binding-resolver", () => ({
    createConcessionBindingResolver: createConcessionBindingResolverMock,
}));

const { saveConcessionPublicationDraftAction } = await import(
    "../../application/save-concession-publication-draft/save-concession-publication-draft.action"
);

const concessionPublicationId = createUuid();
const publicationFormId = createUuid();
const concession = { id: createUuid() };
const answers = {
    formKey: "bg-zk-award-notice",
    providerVersion: "1",
    values: { "section-1.field-1": "value" },
    repeatableInstances: {},
};
const resolver = { resolve: vi.fn() };

beforeEach(() => {
    vi.clearAllMocks();
    createConcessionBindingResolverMock.mockReturnValue(resolver);
});

describe("saveConcessionPublicationDraftAction", () => {
    describe("success", () => {
        it("saves the answers to the publication form, resolving bindings against its concession", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue({
                concession,
                publicationFormId,
            });
            canManageConcessionMock.mockResolvedValue(undefined);
            const saved = success();
            saveDraftMock.mockResolvedValue(saved);

            // Act
            const result = await saveConcessionPublicationDraftAction({
                concessionPublicationId,
                answers,
            });

            // Assert
            expectSuccessResult(result);
            expect(loadPublicationForActionMock).toHaveBeenCalledWith(
                concessionPublicationId,
            );
            expect(canManageConcessionMock).toHaveBeenCalledWith(concession);
            expect(createConcessionBindingResolverMock).toHaveBeenCalledWith(
                concession,
            );
            expect(saveDraftMock).toHaveBeenCalledWith(
                publicationFormId,
                answers,
                resolver,
            );
            expect(result).toBe(saved);
        });
    });

    describe("failure", () => {
        it("rejects a malformed publication id before loading the publication", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await saveConcessionPublicationDraftAction({
                concessionPublicationId: malformedId,
                answers,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(loadPublicationForActionMock).not.toHaveBeenCalled();
            expect(saveDraftMock).not.toHaveBeenCalled();
        });

        it("reports not found when the publication does not exist", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result = await saveConcessionPublicationDraftAction({
                concessionPublicationId,
                answers,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.notFound,
            });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(saveDraftMock).not.toHaveBeenCalled();
        });
    });
});

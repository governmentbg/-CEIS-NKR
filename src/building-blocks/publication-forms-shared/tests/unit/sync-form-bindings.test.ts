import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    computeBoundValuesMock,
    dispatchManyMock,
    findFormByIdMock,
    getActiveFormBindingsMock,
    updateIfUnchangedMock,
} = vi.hoisted(() => ({
    computeBoundValuesMock: vi.fn(),
    dispatchManyMock: vi.fn(),
    findFormByIdMock: vi.fn(),
    getActiveFormBindingsMock: vi.fn(),
    updateIfUnchangedMock: vi.fn(),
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

vi.mock("../../application/bindings/form-bindings", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("../../application/bindings/form-bindings")
    >()),
    computeBoundValues: computeBoundValuesMock,
    getActiveFormBindings: getActiveFormBindingsMock,
}));

import { syncFormBindings } from "../../application/bindings/sync-form-bindings";
import type { PublicationFormBindingResolver } from "../../domain";
import { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";

const formKey = "bg:bgp001";
const providerVersion = "v1";
const publicationFormId = "01970000-0000-7000-8000-000000000031";
const boundNodeKey = "BT-500-Organization-Company#0";
const bindings = [{ nodeKey: boundNodeKey, sourceId: "concedent.name" }];
const boundValues = {
    values: { [boundNodeKey]: "Acme Municipality" },
    repeatables: [],
};
const resolver = {
    resolve: vi.fn(),
} as unknown as PublicationFormBindingResolver;

function formWith(
    status: PublicationFormStatus,
    values: Record<string, string>,
): PublicationForm {
    return new PublicationForm({
        id: publicationFormId,
        formKey,
        kind: PublicationFormKind.BgNational,
        providerVersion,
        status,
        answers: {
            formKey,
            providerVersion,
            values,
            repeatableInstances: {},
        },
        exportedDocumentId: null,
        correctedNoticeVersionIdentifier: null,
        isMigrated: false,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    getActiveFormBindingsMock.mockReturnValue({
        bindings,
        readOnlyNodeIds: [],
    });
    computeBoundValuesMock.mockResolvedValue(boundValues);
    updateIfUnchangedMock.mockResolvedValue(
        formWith(PublicationFormStatus.Draft, {}),
    );
});

describe("syncFormBindings", () => {
    describe("success", () => {
        it("leaves a missing form untouched", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(null);

            // Act
            const result = await syncFormBindings(publicationFormId, resolver);

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(getActiveFormBindingsMock).not.toHaveBeenCalled();
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("leaves a form untouched when no bindings apply to its form key", async () => {
            // Arrange
            const form = formWith(PublicationFormStatus.Draft, {});
            findFormByIdMock.mockResolvedValue(form);
            getActiveFormBindingsMock.mockReturnValue({
                bindings: [],
                readOnlyNodeIds: [],
            });

            // Act
            const result = await syncFormBindings(publicationFormId, resolver);

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(getActiveFormBindingsMock).toHaveBeenCalledWith(
                formKey,
                resolver,
            );
            expect(computeBoundValuesMock).not.toHaveBeenCalled();
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("leaves a form untouched when its answers already hold the bound values", async () => {
            // Arrange
            const existingValues = { [boundNodeKey]: "Acme Municipality" };
            const form = formWith(PublicationFormStatus.Draft, existingValues);
            findFormByIdMock.mockResolvedValue(form);

            // Act
            const result = await syncFormBindings(publicationFormId, resolver);

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(computeBoundValuesMock).toHaveBeenCalledWith(
                form.answers,
                bindings,
                resolver,
            );
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
        });

        it("keeps the answers of a form that is no longer editable", async () => {
            // Arrange
            const existingValues = { [boundNodeKey]: "Old Municipality" };
            const form = formWith(
                PublicationFormStatus.Submitting,
                existingValues,
            );
            findFormByIdMock.mockResolvedValue(form);

            // Act
            const result = await syncFormBindings(publicationFormId, resolver);

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(form.answers.values).toEqual(existingValues);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
        });

        it("writes the merged bound values into a draft and dispatches its domain events", async () => {
            // Arrange
            const form = formWith(PublicationFormStatus.Draft, {});
            findFormByIdMock.mockResolvedValue(form);

            // Act
            const result = await syncFormBindings(publicationFormId, resolver);

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(form.answers.values).toEqual(boundValues.values);
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(form);
            expect(dispatchManyMock).toHaveBeenCalledWith([]);
        });

        it("drops the write without dispatching events when the form advanced since it was read", async () => {
            // Arrange
            const form = formWith(PublicationFormStatus.Draft, {});
            findFormByIdMock.mockResolvedValue(form);
            updateIfUnchangedMock.mockResolvedValue(null);

            // Act
            const result = await syncFormBindings(publicationFormId, resolver);

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(form);
            expect(dispatchManyMock).not.toHaveBeenCalled();
        });
    });
});

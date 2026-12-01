import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    dispatchManyMock,
    findFormByIdMock,
    getProviderForFormKeyMock,
    updateIfUnchangedMock,
} = vi.hoisted(() => ({
    dispatchManyMock: vi.fn(),
    findFormByIdMock: vi.fn(),
    getProviderForFormKeyMock: vi.fn(),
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

vi.mock("../../application/providers/provider-registry", () => ({
    getProviderForFormKey: getProviderForFormKeyMock,
}));

import { syncConcedentOrganization } from "../../application/bindings/sync-concedent-organization";
import type { PublicationFormProvider } from "../../application/providers/publication-form-provider";
import type { ConcedentOrganizationSeedData } from "../../domain";
import { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";

const formKey = "bg:bgp001";
const providerVersion = "v1";
const publicationFormId = "01970000-0000-7000-8000-000000000021";
const organization: ConcedentOrganizationSeedData = {
    name: "Acme Municipality",
};
const nameKey = "BT-500-Organization-Company#0";
const cityKey = "BT-513-Organization-Company#0";

function draftFormWith(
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

function providerManaging(
    buildConcedentOrganizationValues: () => Record<string, string>,
): PublicationFormProvider {
    return {
        buildConcedentOrganizationValues,
    } as unknown as PublicationFormProvider;
}

beforeEach(() => {
    vi.clearAllMocks();
    updateIfUnchangedMock.mockResolvedValue(
        draftFormWith(PublicationFormStatus.Draft, {}),
    );
    getProviderForFormKeyMock.mockReturnValue(null);
});

describe("syncConcedentOrganization", () => {
    describe("success", () => {
        it("leaves a missing form untouched", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(null);

            // Act
            const result = await syncConcedentOrganization(
                publicationFormId,
                organization,
            );

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
        });

        it("leaves a form that reached ready-to-submit untouched", async () => {
            // Arrange
            const form = draftFormWith(PublicationFormStatus.ReadyToSubmit, {
                [nameKey]: "Old Municipality",
            });
            findFormByIdMock.mockResolvedValue(form);
            getProviderForFormKeyMock.mockReturnValue(
                providerManaging(() => ({ [nameKey]: organization.name })),
            );

            // Act
            const result = await syncConcedentOrganization(
                publicationFormId,
                organization,
            );

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(form.answers.values).toEqual({
                [nameKey]: "Old Municipality",
            });
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("leaves a draft untouched when no provider is registered for its form", async () => {
            // Arrange
            const form = draftFormWith(PublicationFormStatus.Draft, {});
            findFormByIdMock.mockResolvedValue(form);
            getProviderForFormKeyMock.mockReturnValue(null);

            // Act
            const result = await syncConcedentOrganization(
                publicationFormId,
                organization,
            );

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(getProviderForFormKeyMock).toHaveBeenCalledWith(formKey);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("leaves a draft untouched when its provider manages no concedent values", async () => {
            // Arrange
            const form = draftFormWith(PublicationFormStatus.Draft, {});
            findFormByIdMock.mockResolvedValue(form);
            getProviderForFormKeyMock.mockReturnValue(
                providerManaging(() => ({})),
            );

            // Act
            const result = await syncConcedentOrganization(
                publicationFormId,
                organization,
            );

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("writes the managed concedent values into a draft and removes blank ones", async () => {
            // Arrange
            const form = draftFormWith(PublicationFormStatus.Draft, {
                [cityKey]: "Old City",
                "BT-1-Other#0": "kept",
            });
            findFormByIdMock.mockResolvedValue(form);
            getProviderForFormKeyMock.mockReturnValue(
                providerManaging(() => ({
                    [nameKey]: organization.name,
                    [cityKey]: "",
                })),
            );

            // Act
            const result = await syncConcedentOrganization(
                publicationFormId,
                organization,
            );

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(form.answers.values).toEqual({
                [nameKey]: organization.name,
                "BT-1-Other#0": "kept",
            });
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(form);
            expect(dispatchManyMock).toHaveBeenCalledWith([]);
        });

        it("drops the write without dispatching events when the draft advanced since it was read", async () => {
            // Arrange
            const form = draftFormWith(PublicationFormStatus.Draft, {});
            findFormByIdMock.mockResolvedValue(form);
            getProviderForFormKeyMock.mockReturnValue(
                providerManaging(() => ({ [nameKey]: organization.name })),
            );
            updateIfUnchangedMock.mockResolvedValue(null);

            // Act
            const result = await syncConcedentOrganization(
                publicationFormId,
                organization,
            );

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(form);
            expect(dispatchManyMock).not.toHaveBeenCalled();
        });
    });
});

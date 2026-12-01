import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { ConcedentUpdatedEvent } from "@/modules/core/contract";
import { buildConcedentProfile } from "./concession-publication-fixtures";

const {
    getConcedentPublicationProfileMock,
    findPublicationFormIdsMock,
    syncConcedentOrganizationMock,
} = vi.hoisted(() => ({
    getConcedentPublicationProfileMock: vi.fn(),
    findPublicationFormIdsMock: vi.fn(),
    syncConcedentOrganizationMock: vi.fn(),
}));

vi.mock("@/modules/core/contract", async (original) => ({
    ...(await original<typeof import("@/modules/core/contract")>()),
    getConcedentPublicationProfile: getConcedentPublicationProfileMock,
}));

vi.mock("@/building-blocks/publication-forms-shared", () => ({
    publicationFormService: {
        syncConcedentOrganization: syncConcedentOrganizationMock,
    },
}));

vi.mock(
    "../../infrastructure/concession-publication-read-only-repository",
    () => ({
        concessionPublicationReadOnlyRepository: {
            findPublicationFormIdsByConcedentOrganizationId:
                findPublicationFormIdsMock,
        },
    }),
);

const { ConcedentUpdatedSyncPublicationForms } = await import(
    "../../application/domain-event-handlers/concedent-updated-sync-publication-forms"
);

const concedentId = createUuid();
const organizationId = createUuid();
const event = ConcedentUpdatedEvent.create({ concedentId, organizationId });

beforeEach(() => {
    vi.clearAllMocks();
});

describe("ConcedentUpdatedSyncPublicationForms", () => {
    describe("success", () => {
        it("syncs the concedent organization onto every publication form of the concedent", async () => {
            // Arrange
            const profile = buildConcedentProfile();
            const formIds = [createUuid(), createUuid()];
            getConcedentPublicationProfileMock.mockResolvedValue(profile);
            findPublicationFormIdsMock.mockResolvedValue(formIds);
            syncConcedentOrganizationMock.mockResolvedValue(success());

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(event);

            // Assert
            expect(getConcedentPublicationProfileMock).toHaveBeenCalledWith(
                organizationId,
            );
            expect(findPublicationFormIdsMock).toHaveBeenCalledWith(
                organizationId,
            );
            expect(syncConcedentOrganizationMock).toHaveBeenCalledTimes(2);
            expect(syncConcedentOrganizationMock).toHaveBeenCalledWith(
                formIds[0],
                expect.objectContaining({ name: profile.organizationName }),
            );
            expect(syncConcedentOrganizationMock).toHaveBeenCalledWith(
                formIds[1],
                expect.objectContaining({ name: profile.organizationName }),
            );
        });

        it("does nothing when the concedent has no publication forms", async () => {
            // Arrange
            getConcedentPublicationProfileMock.mockResolvedValue(
                buildConcedentProfile(),
            );
            findPublicationFormIdsMock.mockResolvedValue([]);

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(event);

            // Assert
            expect(syncConcedentOrganizationMock).not.toHaveBeenCalled();
        });

        it("does nothing when the concedent profile no longer exists", async () => {
            // Arrange
            getConcedentPublicationProfileMock.mockResolvedValue(null);
            findPublicationFormIdsMock.mockResolvedValue([createUuid()]);

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(event);

            // Assert
            expect(syncConcedentOrganizationMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("throws the sync failure keyword so the event is retried", async () => {
            // Arrange
            getConcedentPublicationProfileMock.mockResolvedValue(
                buildConcedentProfile(),
            );
            findPublicationFormIdsMock.mockResolvedValue([createUuid()]);
            syncConcedentOrganizationMock.mockResolvedValue(
                failure({
                    kind: failureKind.state,
                    messageKeyword: "publicationForm.sync.blocked",
                }),
            );

            // Act
            const handle = ConcedentUpdatedSyncPublicationForms.handle(event);

            // Assert
            await expect(handle).rejects.toThrow(
                "publicationForm.sync.blocked",
            );
        });
    });
});

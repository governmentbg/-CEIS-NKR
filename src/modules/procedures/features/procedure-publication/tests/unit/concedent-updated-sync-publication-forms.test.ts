import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { ConcedentUpdatedEvent } from "@/modules/core/contract";

const {
    getConcedentPublicationProfileMock,
    findPublicationFormIdsMock,
    syncConcedentOrganizationMock,
    toSeedDataMock,
} = vi.hoisted(() => ({
    getConcedentPublicationProfileMock: vi.fn(),
    findPublicationFormIdsMock: vi.fn(),
    syncConcedentOrganizationMock: vi.fn(),
    toSeedDataMock: vi.fn(),
}));

vi.mock("@/modules/core/contract", async (original) => ({
    ...(await original<typeof import("@/modules/core/contract")>()),
    getConcedentPublicationProfile: getConcedentPublicationProfileMock,
}));
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: {
            syncConcedentOrganization: syncConcedentOrganizationMock,
        },
    }),
);
vi.mock(
    "../../infrastructure/procedure-publication-read-only-repository",
    () => ({
        procedurePublicationReadOnlyRepository: {
            findPublicationFormIdsByConcedentOrganizationId:
                findPublicationFormIdsMock,
        },
    }),
);
vi.mock("../../application/publication-form-seed", () => ({
    toConcedentOrganizationSeedData: toSeedDataMock,
}));

const { ConcedentUpdatedSyncPublicationForms } = await import(
    "../../application/domain-event-handlers/concedent-updated-sync-publication-forms"
);

const concedentId = createUuid();
const organizationId = createUuid();
const publicationFormId = createUuid();
const secondPublicationFormId = createUuid();
const profile = { organizationName: "Municipality of Burgas" };
const seedData = { organizationName: "Municipality of Burgas" };
const event = ConcedentUpdatedEvent.create({ concedentId, organizationId });

beforeEach(() => {
    vi.clearAllMocks();
    getConcedentPublicationProfileMock.mockResolvedValue(profile);
    findPublicationFormIdsMock.mockResolvedValue([
        publicationFormId,
        secondPublicationFormId,
    ]);
    toSeedDataMock.mockReturnValue(seedData);
    syncConcedentOrganizationMock.mockResolvedValue({ isSuccess: true });
});

describe("ConcedentUpdatedSyncPublicationForms", () => {
    describe("failure", () => {
        it("throws when a publication form cannot take the updated concedent", async () => {
            // Arrange
            syncConcedentOrganizationMock.mockResolvedValueOnce({
                isSuccess: false,
                error: { messageKeyword: "str_core_validation_invalid" },
            });

            // Act
            const act = ConcedentUpdatedSyncPublicationForms.handle(event);

            // Assert
            await expect(act).rejects.toThrow("str_core_validation_invalid");
        });
    });

    describe("success", () => {
        it("syncs the concedent's seed data into every publication form of the concedent", async () => {
            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(event);

            // Assert
            expect(toSeedDataMock).toHaveBeenCalledWith(profile);
            expect(syncConcedentOrganizationMock).toHaveBeenCalledTimes(2);
            expect(syncConcedentOrganizationMock).toHaveBeenCalledWith(
                publicationFormId,
                seedData,
            );
            expect(syncConcedentOrganizationMock).toHaveBeenCalledWith(
                secondPublicationFormId,
                seedData,
            );
        });

        it("does nothing when the concedent has no publication profile", async () => {
            // Arrange
            getConcedentPublicationProfileMock.mockResolvedValue(null);

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(event);

            // Assert
            expect(syncConcedentOrganizationMock).not.toHaveBeenCalled();
        });

        it("does nothing when the concedent has no publication forms", async () => {
            // Arrange
            findPublicationFormIdsMock.mockResolvedValue([]);

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(event);

            // Assert
            expect(toSeedDataMock).not.toHaveBeenCalled();
            expect(syncConcedentOrganizationMock).not.toHaveBeenCalled();
        });
    });
});

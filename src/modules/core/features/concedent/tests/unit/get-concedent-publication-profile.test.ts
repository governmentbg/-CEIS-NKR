import { describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concedent-read-only-repository", () => ({
    concedentReadOnlyRepository: {
        findProfileByOrganizationId: vi.fn(),
    },
}));

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { getConcedentPublicationProfile } from "../../application/get-concedent-publication-profile/get-concedent-publication-profile";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";

const findProfileMock = vi.mocked(
    concedentReadOnlyRepository.findProfileByOrganizationId,
);

const organizationId = "11111111-1111-7111-8111-111111111111";
const unknownSettlementId = "22222222-2222-7222-8222-222222222222";
const organizationName = "Община Тестова";

describe("getConcedentPublicationProfile", () => {
    describe("success", () => {
        it("reports no settlement name when the contact's settlement is not in the nomenclature", async () => {
            // Arrange
            findProfileMock.mockResolvedValue({
                organizationName,
                concedentType: ConcedentType.Municipal,
                concedentContact: {
                    settlementId: unknownSettlementId,
                    nutsCode: "BG411",
                },
                serviceContact: {},
            } as never);

            // Act
            const profile =
                await getConcedentPublicationProfile(organizationId);

            // Assert
            expect(findProfileMock).toHaveBeenCalledWith(organizationId);
            expect(profile?.organizationName).toBe(organizationName);
            expect(profile?.settlementName).toBeNull();
            expect(profile?.nutsCode).toBe("BG411");
        });
    });
});

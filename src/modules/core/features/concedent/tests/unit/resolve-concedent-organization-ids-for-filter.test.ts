import { describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concedent-read-only-repository", () => ({
    concedentReadOnlyRepository: {
        findOrganizationIdsByNameAndType: vi.fn(),
    },
}));

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { resolveConcedentOrganizationIdsForFilter } from "../../application/resolve-concedent-organization-ids-for-filter/resolve-concedent-organization-ids-for-filter";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";

const findIdsMock = vi.mocked(
    concedentReadOnlyRepository.findOrganizationIdsByNameAndType,
);

const organizationId = "11111111-1111-7111-8111-111111111111";

describe("resolveConcedentOrganizationIdsForFilter", () => {
    describe("success", () => {
        it("returns null without querying when neither a name nor a type is requested", async () => {
            // Arrange
            const input = { concedentTypes: [] };

            // Act
            const ids = await resolveConcedentOrganizationIdsForFilter(input);

            // Assert
            expect(ids).toBeNull();
            expect(findIdsMock).not.toHaveBeenCalled();
        });

        it("returns the organization ids matching a requested concedent name", async () => {
            // Arrange
            const concedentName = "Община Тестова";
            findIdsMock.mockResolvedValue([organizationId]);

            // Act
            const ids = await resolveConcedentOrganizationIdsForFilter({
                concedentName,
            });

            // Assert
            expect(ids).toEqual([organizationId]);
            expect(findIdsMock).toHaveBeenCalledWith(concedentName, undefined);
        });

        it("returns the organization ids matching a requested concedent type alone", async () => {
            // Arrange
            const concedentTypes = [ConcedentType.State];
            findIdsMock.mockResolvedValue([]);

            // Act
            const ids = await resolveConcedentOrganizationIdsForFilter({
                concedentTypes,
            });

            // Assert
            expect(ids).toEqual([]);
            expect(findIdsMock).toHaveBeenCalledWith(undefined, concedentTypes);
        });
    });
});

import { describe, expect, it } from "vitest";

import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { getPublishedConcessionsForMap } from "../../application/get-published-concessions-for-map/get-published-concessions-for-map";

describe("getPublishedConcessionsForMap", () => {
    describe("success", () => {
        it("returns a pin without a primary site for a published special-law concession", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Getmap Municipality"),
                concedentName: uniqueName("Getmap Concedent"),
            });
            const concessionName = uniqueName("Концесия за картата");
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName,
            });
            await completeSpecialLawConcessionData({ concessionId });
            await forceOpenConcession({ concessionId });

            // Act
            const pins = await getPublishedConcessionsForMap();

            // Assert
            const pin = pins.find((candidate) => candidate.id === concessionId);
            expect(pin).toBeDefined();
            expect(pin?.concessionName).toBe(concessionName);
            expect(pin?.geoLat).toBe(42.5);
            expect(pin?.geoLng).toBe(27.47);
            expect(pin?.isAboveEuropeanThreshold).toBeNull();
            expect(pin?.primarySite).toBeNull();
        });
    });
});

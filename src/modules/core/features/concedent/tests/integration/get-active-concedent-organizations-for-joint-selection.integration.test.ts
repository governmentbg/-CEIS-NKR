import { describe, expect, it } from "vitest";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { getActiveConcedentOrganizationsForJointSelection } from "../../application/get-active-concedent-organizations-for-joint-selection/get-active-concedent-organizations-for-joint-selection";
import {
    blockOrganization,
    createConcedent,
} from "./concedent-initial-data-factory";

describe("getActiveConcedentOrganizationsForJointSelection", () => {
    describe("success", () => {
        it("offers an active concedent with its name and type", async () => {
            // Arrange
            const organizationName = uniqueName("JointSelection Ministry");
            const concedentName = uniqueName("JointSelection Minister");
            const { organizationId } = await createConcedent({
                organizationName,
                concedentName,
                concedentType: ConcedentType.State,
            });
            const { organizationId: excludeOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("JointSelection Excluded"),
                    concedentName: uniqueName("JointSelection Excluded Mayor"),
                });

            // Act
            const options =
                await getActiveConcedentOrganizationsForJointSelection({
                    excludeOrganizationId,
                });

            // Assert
            expect(
                options.find(
                    (option) => option.organizationId === organizationId,
                ),
            ).toEqual({
                organizationId,
                organizationName,
                concedentName,
                concedentType: ConcedentType.State,
            });
        });

        it("excludes the organization passed as excludeOrganizationId", async () => {
            // Arrange
            const { organizationId: excludeOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("JointSelection Self"),
                    concedentName: uniqueName("JointSelection Self Mayor"),
                });

            // Act
            const options =
                await getActiveConcedentOrganizationsForJointSelection({
                    excludeOrganizationId,
                });

            // Assert
            expect(
                options.some(
                    (option) => option.organizationId === excludeOrganizationId,
                ),
            ).toBe(false);
        });

        it("excludes a blocked concedent", async () => {
            // Arrange
            const { organizationId: blockedOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("JointSelection Blocked"),
                    concedentName: uniqueName("JointSelection Blocked Mayor"),
                });
            const { organizationId: excludeOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("JointSelection Active"),
                    concedentName: uniqueName("JointSelection Active Mayor"),
                });
            await blockOrganization(blockedOrganizationId);

            // Act
            const options =
                await getActiveConcedentOrganizationsForJointSelection({
                    excludeOrganizationId,
                });

            // Assert
            expect(
                options.some(
                    (option) => option.organizationId === blockedOrganizationId,
                ),
            ).toBe(false);
        });
    });
});

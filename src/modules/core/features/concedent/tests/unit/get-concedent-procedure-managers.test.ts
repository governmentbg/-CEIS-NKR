import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { organizationStatus } from "@/building-blocks/domain/organization-status";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { getConcedentProcedureManagers } from "../../application/get-concedent-procedure-managers/get-concedent-procedure-managers";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";

let findActiveEmployeesMock: MockInstance<
    typeof concedentReadOnlyRepository.findActiveEmployeesByOrganizationIds
>;

const organizationId = "11111111-1111-7111-8111-111111111111";
const organizationName = "Община Тестова";
const organizationIds = [organizationId];
const officerEmail = "officer@example.test";
const administratorAndOfficerEmail = "administrator-officer@example.test";
const administratorEmail = "administrator@example.test";
const employees = [
    { email: officerEmail, role: authorizationRoleNames.organizationOfficer },
    {
        email: administratorAndOfficerEmail,
        role: `${authorizationRoleNames.organizationAdministrator},${authorizationRoleNames.organizationOfficer}`,
    },
    {
        email: administratorEmail,
        role: authorizationRoleNames.organizationAdministrator,
    },
];

beforeEach(() => {
    findActiveEmployeesMock = vi.spyOn(
        concedentReadOnlyRepository,
        "findActiveEmployeesByOrganizationIds",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getConcedentProcedureManagers", () => {
    describe("success", () => {
        it("returns the employees of an active concedent whose role lets them manage procedures", async () => {
            // Arrange
            findActiveEmployeesMock.mockResolvedValue([
                {
                    organizationId,
                    organizationName,
                    organizationStatus: organizationStatus.active,
                    employees,
                },
            ]);

            // Act
            const procedureManagers =
                await getConcedentProcedureManagers(organizationIds);

            // Assert
            expect(findActiveEmployeesMock).toHaveBeenCalledWith(
                organizationIds,
            );
            expect(procedureManagers).toEqual([
                {
                    organizationId,
                    organizationName,
                    emails: [officerEmail, administratorAndOfficerEmail],
                },
            ]);
        });

        it("returns no e-mail for a blocked concedent", async () => {
            // Arrange
            findActiveEmployeesMock.mockResolvedValue([
                {
                    organizationId,
                    organizationName,
                    organizationStatus: organizationStatus.blocked,
                    employees,
                },
            ]);

            // Act
            const procedureManagers =
                await getConcedentProcedureManagers(organizationIds);

            // Assert
            expect(procedureManagers).toEqual([
                { organizationId, organizationName, emails: [] },
            ]);
        });
    });
});

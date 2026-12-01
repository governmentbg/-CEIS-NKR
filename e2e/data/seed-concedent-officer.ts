import { hashPassword } from "better-auth/crypto";

import {
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import type { PrismaClient } from "@/generated/prisma/client";

import { concedentOfficer } from "./concedent-officer";

const auditUserId = "00000000-0000-0000-0000-000000000000";

// The same two roles a real concedent employee receives when accepting the
// invitation the system administrator sends on creating the concedent.
const concedentEmployeeRoles =
    "organization_administrator,organization_officer";

const settlement = settlements.all[0];

// Creating a procedure or a concession is refused until both contact-details
// rows are complete, so they are written valid rather than empty as onboarding
// leaves them.
function buildContactDetails(type: "concedent" | "service") {
    return {
        concedentId: concedentOfficer.concedentId,
        type,
        districtId:
            municipalities.getById(settlement.municipalityId)?.districtId ?? "",
        municipalityId: settlement.municipalityId,
        settlementId: settlement.id,
        nutsCode: nutsCodes.all[0].id,
        postCode: "1000",
        address: "1 Central Square",
        email: "office@example.test",
        websiteUrl: "https://example.test",
        phoneNumber: "+359888123456",
        faxNumber: "",
        serviceName: type === "service" ? "Citizen Service Desk" : "",
        createdByUserId: auditUserId,
        updatedByUserId: auditUserId,
    };
}

export async function seedConcedentOfficer(
    prisma: PrismaClient,
): Promise<void> {
    const now = new Date();
    const audit = {
        createdByUserId: auditUserId,
        updatedByUserId: auditUserId,
    };

    await prisma.user.create({
        data: {
            id: concedentOfficer.userId,
            firstName: "E2E",
            lastName: "Officer",
            email: concedentOfficer.email,
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
        },
    });

    await prisma.account.create({
        data: {
            id: concedentOfficer.accountId,
            accountId: concedentOfficer.userId,
            providerId: "credential",
            userId: concedentOfficer.userId,
            password: await hashPassword(concedentOfficer.password),
            createdAt: now,
            updatedAt: now,
        },
    });

    await prisma.organization.create({
        data: {
            id: concedentOfficer.organizationId,
            name: "E2E Министерство",
            slug: "e2e-officer-concedent",
            contactPersonEmail: concedentOfficer.email,
            organizationType: "Concedent",
            ...audit,
        },
    });

    // State, because the concession spec creates a ЗУЧК concession, which a
    // municipal concedent may not create; opening it derives the Lot ID digit
    // from this type too.
    await prisma.concedent.create({
        data: {
            id: concedentOfficer.concedentId,
            organizationId: concedentOfficer.organizationId,
            concedentType: "state",
            organizationName: "E2E Министерство",
            concedentName: "E2E Министерство",
            ...audit,
        },
    });

    await prisma.concedentContactDetails.createMany({
        data: [
            {
                id: concedentOfficer.concedentContactDetailsId,
                ...buildContactDetails("concedent"),
            },
            {
                id: concedentOfficer.serviceContactDetailsId,
                ...buildContactDetails("service"),
            },
        ],
    });

    await prisma.employee.create({
        data: {
            id: concedentOfficer.employeeId,
            userId: concedentOfficer.userId,
            organizationId: concedentOfficer.organizationId,
            role: concedentEmployeeRoles,
            ...audit,
        },
    });
}

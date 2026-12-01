import "server-only";

import { employeeStatus } from "../../../domain/employee-status";
import { createUuid } from "../../../domain/ids";
import { invitationStatus } from "../../../domain/invitation-status";
import { organizationStatus } from "../../../domain/organization-status";
import { getDatabaseClient } from "../../database";
import type {
    EauthUserRecord,
    EauthUserStore,
} from "./eauth-user-provisioning";

export const eauthProviderId = "eauth";

// Users are written through Prisma rather than Better Auth's own user creation:
// the admin plugin adds a `role` field the registry's user table does not carry,
// which is why the credential registration path writes them this way too.
export const eauthUserRepository: EauthUserStore = {
    async createUser({
        email,
        firstName,
        lastName,
        middleName,
        phone,
        uniqueIdentificationNumberHash,
    }) {
        const database = getDatabaseClient();
        const user = await database.user.create({
            data: {
                email,
                emailVerified: true,
                firstName,
                id: createUuid(),
                lastName,
                middleName,
                phone,
                uniqueIdentificationNumberHash,
            },
            select: selectedUserFields,
        });

        return user;
    },
    async findUserByEmail(email) {
        return await findUser({ email });
    },
    async findUserByUniqueIdentificationNumberHash(
        uniqueIdentificationNumberHash,
    ) {
        return await findUser({ uniqueIdentificationNumberHash });
    },
    async hasAcceptableInvitationById(invitationId) {
        return await hasAcceptableInvitation({ id: invitationId });
    },
    async hasAcceptableInvitationForEmail(email) {
        return await hasAcceptableInvitation({ email: email.toLowerCase() });
    },
    async hasActiveOrganizationMembership(userId) {
        const database = getDatabaseClient();
        const employee = await database.employee.findFirst({
            select: { id: true },
            where: {
                organization: { status: organizationStatus.active },
                status: employeeStatus.active,
                userId,
            },
        });

        return employee !== null;
    },
    async linkEauthAccount({ accountId, userId }) {
        const database = getDatabaseClient();
        const now = new Date();

        await database.account.create({
            data: {
                accountId,
                createdAt: now,
                id: createUuid(),
                providerId: eauthProviderId,
                updatedAt: now,
                userId,
            },
        });
    },
};

const selectedUserFields = {
    culture: true,
    email: true,
    id: true,
    uniqueIdentificationNumberHash: true,
} as const;

async function hasAcceptableInvitation(
    where: { readonly id: string } | { readonly email: string },
): Promise<boolean> {
    const database = getDatabaseClient();
    const invitation = await database.invitation.findFirst({
        select: { id: true },
        where: {
            ...where,
            expiresAt: { gte: new Date() },
            organization: { status: organizationStatus.active },
            status: invitationStatus.pending,
        },
    });

    return invitation !== null;
}

async function findUser(
    where:
        | { readonly email: string }
        | { readonly uniqueIdentificationNumberHash: string },
): Promise<EauthUserRecord | null> {
    const database = getDatabaseClient();

    return await database.user.findUnique({
        select: selectedUserFields,
        where,
    });
}

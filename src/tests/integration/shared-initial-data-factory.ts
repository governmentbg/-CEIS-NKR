import {
    createDocumentAction,
    createPresignedUploadUrlAction,
} from "@/building-blocks/document";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { organizationStatus } from "@/building-blocks/domain/organization-status";
import { prisma } from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";
// Module internals are reached via relative paths (the absolute `@/modules/*`
// deep-import lint rule applies only to non-relative specifiers), matching how
// the co-located feature specs import their actions.
import { createConcedentAction } from "../../modules/core/features/concedent/application/create-concedent/create-concedent.action";
import { updateConcedentAction } from "../../modules/core/features/concedent/application/update-concedent/update-concedent.action";
import type { UpdateConcedentFormInput } from "../../modules/core/features/concedent/application/update-concedent/update-concedent.validation";
import { updateConcedentAsAdminAction } from "../../modules/core/features/concedent/application/update-concedent-as-admin/update-concedent-as-admin.action";
import { ConcedentContactDetailsType } from "../../modules/core/features/concedent/domain/concedent-contact-details-type";
import { acceptOrganizationInvitationAction } from "../../modules/core/features/organization/application/accept-organization-invitation/accept-organization-invitation.action";
import { createOrganizationInvitationAction } from "../../modules/core/features/organization/application/create-organization-invitation/create-organization-invitation.action";
import { updateEmployeeRolesAction } from "../../modules/core/features/organization/application/update-employee-roles/update-employee-roles.action";
import { updateOrganizationStatusAction } from "../../modules/core/features/organization/application/update-organization-status/update-organization-status.action";
import { setBanStatusAction } from "../../modules/core/features/user/application/set-ban-status/set-ban-status.action";
import { createProcedureDocumentAction } from "../../modules/procedures/features/procedure-documents/application/create-procedure-document/create-procedure-document.action";
import { getRequiredProcedureDocumentTypes } from "../../modules/procedures/features/procedure-documents/domain/procedure-document-type";

import { getCurrentRequestHeaders, setCurrentRequestHeaders } from "./context";
import {
    signInAsSeededSystemAdministrator,
    signInAsUser,
    signOut,
} from "./test-auth";
import { findSeededSystemAdminOrganization } from "./test-repository";
import { uniqueName } from "./unique-fixture-data";

export type CreateConcedentOptions = {
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concedentType?: ConcedentType;
    readonly invitationEmail?: string;
    readonly signInAsConcedent?: boolean;
    readonly roles?: readonly string[];
};

export type CreatedConcedent = {
    readonly concedentId: string;
    readonly organizationId: string;
    readonly employeeId: string;
    readonly employeeUserId: string;
    readonly invitationEmail: string;
};

export async function createConcedent({
    organizationName,
    concedentName,
    concedentType = ConcedentType.Municipal,
    invitationEmail,
    signInAsConcedent = false,
    roles,
}: CreateConcedentOptions): Promise<CreatedConcedent> {
    const email = (
        invitationEmail ??
        `${organizationName.replace(/\s+/g, "-").toLowerCase()}@example.test`
    ).toLowerCase();

    await signInAsSeededSystemAdministrator();
    const createResult = await createConcedentAction({
        organizationName,
        concedentName,
        concedentType,
        invitationEmail: email,
    });
    expectSuccessResult(createResult);

    const { concedentId, organizationId } = createResult.value;
    const invitation = await prisma.invitation.findFirstOrThrow({
        where: { organizationId, email },
    });

    const now = new Date();
    const employee = await prisma.user.create({
        data: {
            id: createUuid(),
            firstName: "Concedent",
            lastName: "Administrator",
            email,
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
        },
    });
    await signInAsUser(employee.id);
    const acceptResult = await acceptOrganizationInvitationAction(
        invitation.id,
    );
    expectSuccessResult(acceptResult);

    const employeeRecord = await prisma.employee.findFirstOrThrow({
        where: {
            userId: employee.id,
            organizationId,
        },
    });

    if (roles && roles.length > 0) {
        const rolesResult = await updateEmployeeRolesAction(employeeRecord.id, [
            ...roles,
        ]);
        expectSuccessResult(rolesResult);
    }

    if (signInAsConcedent) {
        await signInAsUser(employee.id);
    } else {
        signOut();
    }

    return {
        concedentId,
        organizationId,
        employeeId: employeeRecord.id,
        employeeUserId: employee.id,
        invitationEmail: email,
    };
}

export type ConcedentContactDetailsInput =
    UpdateConcedentFormInput["contactDetails"][number];

// A real, internally consistent location drawn from the nomenclatures, reused by
// every spec that needs valid contact-details input or assertions.
const settlement = settlements.all[0];
export const validSettlementId = settlement.id;
export const validMunicipalityId = settlement.municipalityId;
export const validDistrictId =
    municipalities.getById(validMunicipalityId)?.districtId ?? "";
export const validNutsCode = nutsCodes.all[0].id;
export const validPostCode = "1000";
export const validAddress = "1 Central Square";
export const validEmail = "office@example.test";
export const validWebsiteUrl = "https://example.test";
export const validPhoneNumber = "+359888123456";
export const validServiceName = "Citizen Service Desk";

export function buildContactDetailsInput(
    type: ConcedentContactDetailsType,
): ConcedentContactDetailsInput {
    return {
        type,
        districtId: validDistrictId,
        municipalityId: validMunicipalityId,
        settlementId: validSettlementId,
        nutsCode: validNutsCode,
        postCode: validPostCode,
        address: validAddress,
        email: validEmail,
        websiteUrl: validWebsiteUrl,
        phoneNumber: validPhoneNumber,
        faxNumber: "",
        serviceName:
            type === ConcedentContactDetailsType.Service
                ? validServiceName
                : "",
    };
}

export async function fillConcedentContactDetails(
    concedentId: string,
    overrides?: Partial<Omit<ConcedentContactDetailsInput, "type">>,
): Promise<void> {
    const result = await updateConcedentAction({
        concedentId,
        contactDetails: [
            {
                ...buildContactDetailsInput(
                    ConcedentContactDetailsType.Concedent,
                ),
                ...overrides,
            },
            {
                ...buildContactDetailsInput(
                    ConcedentContactDetailsType.Service,
                ),
                ...overrides,
            },
        ],
    });
    expectSuccessResult(result);
}

export type UpdateConcedentOrganizationNameOptions = {
    readonly concedentId: string;
    readonly concedentName: string;
    readonly organizationName: string;
};

export async function updateConcedentOrganizationName({
    concedentId,
    concedentName,
    organizationName,
}: UpdateConcedentOrganizationNameOptions): Promise<void> {
    const callerHeaders = getCurrentRequestHeaders();

    try {
        await signInAsSeededSystemAdministrator();
        const result = await updateConcedentAsAdminAction({
            concedentId,
            organizationName,
            concedentName,
            contactDetails: [
                buildContactDetailsInput(ConcedentContactDetailsType.Concedent),
                buildContactDetailsInput(ConcedentContactDetailsType.Service),
            ],
        });
        expectSuccessResult(result);
    } finally {
        setCurrentRequestHeaders(callerHeaders);
    }
}

/** Renames only the authority (`concedentName`) of an organization's concedent profile, as a system administrator does. */
export async function renameConcedentProfile({
    organizationId,
    concedentName,
}: {
    readonly organizationId: string;
    readonly concedentName: string;
}): Promise<void> {
    const concedent = await prisma.concedent.findUniqueOrThrow({
        where: { organizationId },
        select: { id: true, organizationName: true },
    });

    await updateConcedentOrganizationName({
        concedentId: concedent.id,
        organizationName: concedent.organizationName,
        concedentName,
    });
}

export async function blockOrganization(organizationId: string): Promise<void> {
    const callerHeaders = getCurrentRequestHeaders();

    try {
        await signInAsSeededSystemAdministrator();
        const result = await updateOrganizationStatusAction(
            organizationId,
            organizationStatus.blocked,
        );
        expectSuccessResult(result);
    } finally {
        setCurrentRequestHeaders(callerHeaders);
    }
}

export async function banUser(userId: string): Promise<void> {
    const callerHeaders = getCurrentRequestHeaders();

    try {
        await signInAsSeededSystemAdministrator();
        const result = await setBanStatusAction(userId, true);
        expectSuccessResult(result);
    } finally {
        setCurrentRequestHeaders(callerHeaders);
    }
}

export type CreatePendingConcedentInvitationOptions = {
    readonly organizationId: string;
    readonly inviterUserId: string;
    readonly email: string;
    readonly roles: readonly string[];
};

export type CreatedPendingConcedentInvitation = {
    readonly invitationId: string;
    readonly email: string;
};

export async function createPendingConcedentInvitation({
    organizationId,
    inviterUserId,
    email,
    roles,
}: CreatePendingConcedentInvitationOptions): Promise<CreatedPendingConcedentInvitation> {
    const normalizedEmail = email.toLowerCase();

    await signInAsUser(inviterUserId);
    const inviteResult = await createOrganizationInvitationAction(
        toInvitationInput(normalizedEmail, organizationId, roles),
    );
    expectSuccessResult(inviteResult);

    const invitation = await prisma.invitation.findFirstOrThrow({
        where: { organizationId, email: normalizedEmail, status: "pending" },
    });

    return { invitationId: invitation.id, email: normalizedEmail };
}

export type InviteConcedentEmployeeOptions =
    CreatePendingConcedentInvitationOptions;

export type PendingConcedentInvitation = {
    readonly invitationId: string;
    readonly inviteeUserId: string;
    readonly email: string;
};

export async function invitePendingConcedentEmployee(
    options: InviteConcedentEmployeeOptions,
): Promise<PendingConcedentInvitation> {
    const { invitationId, email } =
        await createPendingConcedentInvitation(options);
    const { userId } = await createSignedInUser({ email });

    return {
        invitationId,
        inviteeUserId: userId,
        email,
    };
}

export type CreateSignedInUserOptions = {
    readonly email: string;
};

export type CreatedSignedInUser = {
    readonly userId: string;
    readonly email: string;
};

// Creates a bare user holding no membership and installs a session for it, the
// state an eAuth person is in right after provisioning.
export async function createSignedInUser({
    email,
}: CreateSignedInUserOptions): Promise<CreatedSignedInUser> {
    const normalizedEmail = email.toLowerCase();
    const now = new Date();
    const user = await prisma.user.create({
        data: {
            id: createUuid(),
            firstName: "Concedent",
            lastName: "Employee",
            email: normalizedEmail,
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
        },
    });
    await signInAsUser(user.id);

    return { userId: user.id, email: normalizedEmail };
}

export type AcceptInvitationOptions = {
    readonly invitationId: string;
    readonly userId: string;
};

export async function acceptInvitationAsUser({
    invitationId,
    userId,
}: AcceptInvitationOptions): Promise<void> {
    await signInAsUser(userId);
    const acceptResult = await acceptOrganizationInvitationAction(invitationId);
    expectSuccessResult(acceptResult);
    signOut();
}

export type AddConcedentEmployeeOptions = InviteConcedentEmployeeOptions & {
    readonly signInAsEmployee?: boolean;
};

export type AddedConcedentEmployee = {
    readonly employeeId: string;
    readonly userId: string;
    readonly email: string;
};

export async function addConcedentEmployee({
    organizationId,
    inviterUserId,
    email,
    roles,
    signInAsEmployee = false,
}: AddConcedentEmployeeOptions): Promise<AddedConcedentEmployee> {
    const {
        invitationId,
        inviteeUserId,
        email: normalizedEmail,
    } = await invitePendingConcedentEmployee({
        organizationId,
        inviterUserId,
        email,
        roles,
    });

    const acceptResult = await acceptOrganizationInvitationAction(invitationId);
    expectSuccessResult(acceptResult);

    const employee = await prisma.employee.findFirstOrThrow({
        where: { userId: inviteeUserId, organizationId },
    });

    if (signInAsEmployee) {
        await signInAsUser(inviteeUserId);
    } else {
        signOut();
    }

    return {
        employeeId: employee.id,
        userId: inviteeUserId,
        email: normalizedEmail,
    };
}

export type AddSystemAdminEmployeeOptions = {
    readonly email: string;
    readonly roles: readonly string[];
    readonly signInAsEmployee?: boolean;
};

export type AddedSystemAdminEmployee = {
    readonly employeeId: string;
    readonly userId: string;
    readonly email: string;
};

export async function addSystemAdminEmployee({
    email,
    roles,
    signInAsEmployee = false,
}: AddSystemAdminEmployeeOptions): Promise<AddedSystemAdminEmployee> {
    const normalizedEmail = email.toLowerCase();
    const organization = await findSeededSystemAdminOrganization();

    await signInAsSeededSystemAdministrator();
    const inviteResult = await createOrganizationInvitationAction(
        toInvitationInput(normalizedEmail, organization.id, roles),
    );
    expectSuccessResult(inviteResult);

    const invitation = await prisma.invitation.findFirstOrThrow({
        where: {
            organizationId: organization.id,
            email: normalizedEmail,
            status: "pending",
        },
    });

    const now = new Date();
    const user = await prisma.user.create({
        data: {
            id: createUuid(),
            firstName: "System",
            lastName: "Employee",
            email: normalizedEmail,
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
        },
    });
    await signInAsUser(user.id);
    const acceptResult = await acceptOrganizationInvitationAction(
        invitation.id,
    );
    expectSuccessResult(acceptResult);

    const employee = await prisma.employee.findFirstOrThrow({
        where: { userId: user.id, organizationId: organization.id },
    });

    if (signInAsEmployee) {
        await signInAsUser(user.id);
    } else {
        signOut();
    }

    return {
        employeeId: employee.id,
        userId: user.id,
        email: normalizedEmail,
    };
}

const validImageSha256Hash = `${"A".repeat(43)}=`;

export async function createPublicImageDocument({
    scopeId,
    name = "image.png",
}: {
    readonly scopeId: string;
    readonly name?: string;
}): Promise<{ readonly documentId: string }> {
    const presigned = await createPresignedUploadUrlAction({
        name,
        contentType: "image/png",
        isPrivate: false,
        size: 1024,
        sha256Hash: validImageSha256Hash,
        scopeId,
    });
    expectSuccessResult(presigned);

    const { document, uploadValidation } = presigned.value;
    const createResult = await createDocumentAction({
        bucket: document.bucket,
        cloudName: document.cloudName,
        contentType: document.contentType,
        id: document.id,
        name: document.name,
        scopeId: document.scopeId,
        sha256Hash: document.sha256Hash,
        size: document.size,
        uploadValidation,
    });
    expectSuccessResult(createResult);

    return { documentId: document.id };
}

// Attaches one active document for each publish-required type, satisfying the
// procedure-documents publish gate. Derived from the domain's required-type
// list so a newly required type arranges itself here instead of silently
// leaving every publish fixture short of the gate.
export async function attachRequiredProcedureDocuments(
    procedureId: string,
): Promise<void> {
    for (const type of getRequiredProcedureDocumentTypes()) {
        const { documentId } = await createPublicImageDocument({
            scopeId: procedureId,
        });
        const result = await createProcedureDocumentAction({
            procedureId,
            documentId,
            type,
            description: uniqueName("Document"),
        });
        expectSuccessResult(result);
    }
}

function toInvitationInput(
    email: string,
    organizationId: string,
    roles: readonly string[],
) {
    return { email, organizationId, roles: [...roles] };
}

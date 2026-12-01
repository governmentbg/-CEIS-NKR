import "server-only";

// Imported by file path rather than the application-log barrel: the barrel also
// exports `logCurrentUserOperation`, which resolves the current user through the
// authorization service and therefore imports Better Auth back into this file's
// import graph.
import { applicationLogService } from "../../../application-log/application/application-log-service";
import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "../../../application-log/domain/application-log-entry";
import type { CultureType } from "../../../domain/culture-type";
import { executeInTransaction } from "../../database";
import { getUniqueIdentificationNumberHash } from "../unique-identification-number";
import {
    parseEauthPersonName,
    parseEauthUniqueIdentificationNumber,
} from "./eauth-attributes";
import type { EauthAuthenticatedPerson } from "./eauth-response";

export const eauthSignInErrorCodes = {
    authenticationCancelled: "authentication_cancelled",
    emailAlreadyUsed: "email_already_used",
    emailMissing: "email_missing",
    identifierNotSupported: "identifier_not_supported",
    organizationAccessRequired: "organization_access_required",
    responseRejected: "response_rejected",
} as const;

export type EauthSignInErrorCode =
    (typeof eauthSignInErrorCodes)[keyof typeof eauthSignInErrorCodes];

export type EauthUserRecord = {
    readonly culture: CultureType;
    readonly email: string;
    readonly id: string;
    readonly uniqueIdentificationNumberHash: string | null;
};

export type CreateEauthUserInput = {
    readonly email: string;
    readonly firstName: string;
    readonly lastName: string | null;
    readonly middleName: string | null;
    readonly phone: string | null;
    readonly uniqueIdentificationNumberHash: string;
};

export type EauthUserStore = {
    createUser(input: CreateEauthUserInput): Promise<EauthUserRecord>;
    findUserByEmail(email: string): Promise<EauthUserRecord | null>;
    findUserByUniqueIdentificationNumberHash(
        uniqueIdentificationNumberHash: string,
    ): Promise<EauthUserRecord | null>;
    hasAcceptableInvitationById(invitationId: string): Promise<boolean>;
    hasAcceptableInvitationForEmail(email: string): Promise<boolean>;
    hasActiveOrganizationMembership(userId: string): Promise<boolean>;
    linkEauthAccount(input: {
        readonly accountId: string;
        readonly userId: string;
    }): Promise<void>;
};

export type ResolveEauthUserResult =
    | { readonly errorCode: EauthSignInErrorCode; readonly isSuccess: false }
    | { readonly isSuccess: true; readonly user: EauthUserRecord };

export async function resolveEauthUser({
    invitationId,
    ipAddress,
    person,
    store,
}: {
    readonly invitationId: string | null;
    readonly ipAddress: string | null;
    readonly person: EauthAuthenticatedPerson;
    readonly store: EauthUserStore;
}): Promise<ResolveEauthUserResult> {
    const uniqueIdentificationNumber = parseEauthUniqueIdentificationNumber(
        person.personIdentifier,
    );

    if (!uniqueIdentificationNumber) {
        return {
            errorCode: eauthSignInErrorCodes.identifierNotSupported,
            isSuccess: false,
        };
    }

    const uniqueIdentificationNumberHash = getUniqueIdentificationNumberHash(
        uniqueIdentificationNumber,
    );
    const existingUser = await store.findUserByUniqueIdentificationNumberHash(
        uniqueIdentificationNumberHash,
    );

    if (existingUser) {
        const [hasMembership, hasInvitation] = await Promise.all([
            store.hasActiveOrganizationMembership(existingUser.id),
            hasAcceptableInvitation({
                email: existingUser.email,
                invitationId,
                store,
            }),
        ]);

        if (!hasMembership && !hasInvitation) {
            return {
                errorCode: eauthSignInErrorCodes.organizationAccessRequired,
                isSuccess: false,
            };
        }

        return { isSuccess: true, user: existingUser };
    }

    const email = person.email?.toLowerCase() ?? null;

    if (!email) {
        return {
            errorCode: eauthSignInErrorCodes.emailMissing,
            isSuccess: false,
        };
    }

    // The identifier is the identity, so an address already held by a different
    // person is a conflict to report rather than an account to take over.
    if (await store.findUserByEmail(email)) {
        return {
            errorCode: eauthSignInErrorCodes.emailAlreadyUsed,
            isSuccess: false,
        };
    }

    // A person the registry does not know yet can only be here on an
    // invitation, so an account is provisioned for one rather than ahead of one.
    if (!(await hasAcceptableInvitation({ email, invitationId, store }))) {
        return {
            errorCode: eauthSignInErrorCodes.organizationAccessRequired,
            isSuccess: false,
        };
    }

    const personName = parseEauthPersonName(person.personName);
    const provisionedUser = await executeInTransaction(async () => {
        const user = await store.createUser({
            email,
            firstName: personName.firstName,
            lastName: personName.lastName,
            middleName: personName.middleName,
            phone: person.phone,
            uniqueIdentificationNumberHash,
        });

        await store.linkEauthAccount({
            accountId: person.personIdentifier,
            userId: user.id,
        });

        await applicationLogService.log({
            createdByUserId: user.id,
            ipAddress,
            moduleType: applicationLogModuleType.user,
            operationType: applicationLogOperationType.register,
        });

        return user;
    });

    return { isSuccess: true, user: provisionedUser };
}

// An invitation addressed to the person's email admits them, and so does the
// invitation whose link brought them here: the eAuth account may well use a
// different address than the one the organization invited.
async function hasAcceptableInvitation({
    email,
    invitationId,
    store,
}: {
    readonly email: string;
    readonly invitationId: string | null;
    readonly store: EauthUserStore;
}): Promise<boolean> {
    const [forEmail, forLink] = await Promise.all([
        store.hasAcceptableInvitationForEmail(email),
        invitationId ? store.hasAcceptableInvitationById(invitationId) : false,
    ]);

    return forEmail || forLink;
}

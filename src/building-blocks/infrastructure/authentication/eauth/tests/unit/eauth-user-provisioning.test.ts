import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock(
    "../../../../../application-log/application/application-log-service",
    () => ({
        applicationLogService: {
            log: vi.fn(),
        },
    }),
);

import { applicationLogService } from "../../../../../application-log/application/application-log-service";
import { applicationLogOperationType } from "../../../../../application-log/domain/application-log-entry";
import { getUniqueIdentificationNumberHash } from "../../../unique-identification-number";
import type { EauthAuthenticatedPerson } from "../../eauth-response";
import {
    type CreateEauthUserInput,
    type EauthUserRecord,
    type EauthUserStore,
    eauthSignInErrorCodes,
    resolveEauthUser,
} from "../../eauth-user-provisioning";

const uniqueIdentificationNumber = "1010101010";
const person: EauthAuthenticatedPerson = {
    email: "Ivan@Example.Invalid",
    personIdentifier: `PNOBG-${uniqueIdentificationNumber}`,
    personName: "Иван Иванов Петров",
    phone: "+359888123456",
};
const ipAddress = "10.0.0.7";
const linkedInvitationId = "66666666-6666-7666-8666-666666666666";

type TestStore = EauthUserStore & {
    readonly createdUsers: CreateEauthUserInput[];
    readonly invitationIdLookups: string[];
    readonly linkedAccounts: { accountId: string; userId: string }[];
};

function createTestStore({
    hasAcceptableInvitationById = false,
    hasAcceptableInvitationForEmail = false,
    hasActiveOrganizationMembership = false,
    userByEmail = null,
    userByHash = null,
}: {
    hasAcceptableInvitationById?: boolean;
    hasAcceptableInvitationForEmail?: boolean;
    hasActiveOrganizationMembership?: boolean;
    userByEmail?: EauthUserRecord | null;
    userByHash?: EauthUserRecord | null;
} = {}): TestStore {
    const createdUsers: CreateEauthUserInput[] = [];
    const invitationIdLookups: string[] = [];
    const linkedAccounts: { accountId: string; userId: string }[] = [];

    return {
        createdUsers,
        invitationIdLookups,
        linkedAccounts,
        async createUser(input) {
            createdUsers.push(input);

            return {
                culture: "bg",
                email: input.email,
                id: "11111111-1111-7111-8111-111111111111",
                uniqueIdentificationNumberHash:
                    input.uniqueIdentificationNumberHash,
            };
        },
        async findUserByEmail() {
            return userByEmail;
        },
        async findUserByUniqueIdentificationNumberHash() {
            return userByHash;
        },
        async hasAcceptableInvitationById(invitationId) {
            invitationIdLookups.push(invitationId);

            return hasAcceptableInvitationById;
        },
        async hasAcceptableInvitationForEmail() {
            return hasAcceptableInvitationForEmail;
        },
        async hasActiveOrganizationMembership() {
            return hasActiveOrganizationMembership;
        },
        async linkEauthAccount(input) {
            linkedAccounts.push(input);
        },
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("resolveEauthUser", () => {
    describe("success", () => {
        it("returns the user already holding the identification number hash", async () => {
            // Arrange
            const existingUser: EauthUserRecord = {
                culture: "bg",
                email: "existing@example.invalid",
                id: "22222222-2222-7222-8222-222222222222",
                uniqueIdentificationNumberHash:
                    getUniqueIdentificationNumberHash(
                        uniqueIdentificationNumber,
                    ),
            };
            const store = createTestStore({
                hasActiveOrganizationMembership: true,
                userByHash: existingUser,
            });

            // Act
            const result = await resolveEauthUser({
                invitationId: null,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(result).toEqual({ isSuccess: true, user: existingUser });
            expect(store.createdUsers).toEqual([]);
            expect(applicationLogService.log).not.toHaveBeenCalled();
        });

        it("returns an existing user that has an acceptable invitation but no membership", async () => {
            // Arrange
            const existingUser: EauthUserRecord = {
                culture: "bg",
                email: "invited@example.invalid",
                id: "44444444-4444-7444-8444-444444444444",
                uniqueIdentificationNumberHash:
                    getUniqueIdentificationNumberHash(
                        uniqueIdentificationNumber,
                    ),
            };
            const store = createTestStore({
                hasAcceptableInvitationForEmail: true,
                userByHash: existingUser,
            });

            // Act
            const result = await resolveEauthUser({
                invitationId: null,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(result).toEqual({ isSuccess: true, user: existingUser });
            expect(store.createdUsers).toEqual([]);
        });

        it("returns an existing user without membership when the return url carries an acceptable invitation", async () => {
            // Arrange
            const existingUser: EauthUserRecord = {
                culture: "bg",
                email: "other-address@example.invalid",
                id: "77777777-7777-7777-8777-777777777777",
                uniqueIdentificationNumberHash:
                    getUniqueIdentificationNumberHash(
                        uniqueIdentificationNumber,
                    ),
            };
            const store = createTestStore({
                hasAcceptableInvitationById: true,
                userByHash: existingUser,
            });

            // Act
            const result = await resolveEauthUser({
                invitationId: linkedInvitationId,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(result).toEqual({ isSuccess: true, user: existingUser });
            expect(store.invitationIdLookups).toEqual([linkedInvitationId]);
            expect(store.createdUsers).toEqual([]);
        });

        it("provisions a user from the assertion on a first sign-in", async () => {
            // Arrange
            const store = createTestStore({
                hasAcceptableInvitationForEmail: true,
            });

            // Act
            const result = await resolveEauthUser({
                invitationId: null,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(store.createdUsers).toEqual([
                {
                    email: "ivan@example.invalid",
                    firstName: "Иван",
                    lastName: "Петров",
                    middleName: "Иванов",
                    phone: person.phone,
                    uniqueIdentificationNumberHash:
                        getUniqueIdentificationNumberHash(
                            uniqueIdentificationNumber,
                        ),
                },
            ]);
            expect(store.invitationIdLookups).toEqual([]);
        });

        it("provisions a person invited at another address when the return url carries the invitation", async () => {
            // Arrange
            const store = createTestStore({
                hasAcceptableInvitationById: true,
            });

            // Act
            const result = await resolveEauthUser({
                invitationId: linkedInvitationId,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(store.invitationIdLookups).toEqual([linkedInvitationId]);
            expect(store.createdUsers).toEqual([
                expect.objectContaining({ email: "ivan@example.invalid" }),
            ]);
        });

        it("links the provisioned user to the eAuth person identifier", async () => {
            // Arrange
            const store = createTestStore({
                hasAcceptableInvitationForEmail: true,
            });

            // Act
            const result = await resolveEauthUser({
                invitationId: null,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(store.linkedAccounts).toEqual([
                {
                    accountId: person.personIdentifier,
                    userId: result.isSuccess ? result.user.id : null,
                },
            ]);
        });

        it("records the registration of a provisioned user in the application log", async () => {
            // Arrange
            const store = createTestStore({
                hasAcceptableInvitationForEmail: true,
            });

            // Act
            const result = await resolveEauthUser({
                invitationId: null,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(applicationLogService.log).toHaveBeenCalledWith(
                expect.objectContaining({
                    createdByUserId: result.isSuccess ? result.user.id : null,
                    ipAddress,
                    operationType: applicationLogOperationType.register,
                }),
            );
        });
    });

    describe("failure", () => {
        it("refuses an identity that is not confirmed by an identification number", async () => {
            // Arrange
            const store = createTestStore();

            // Act
            const result = await resolveEauthUser({
                invitationId: null,
                ipAddress,
                person: { ...person, personIdentifier: "PASBG-123456789" },
                store,
            });

            // Assert
            expect(result).toEqual({
                errorCode: eauthSignInErrorCodes.identifierNotSupported,
                isSuccess: false,
            });
            expect(store.createdUsers).toEqual([]);
        });

        it("refuses a first sign-in without an email attribute", async () => {
            // Arrange
            const store = createTestStore({
                hasAcceptableInvitationById: true,
            });

            // Act
            const result = await resolveEauthUser({
                invitationId: linkedInvitationId,
                ipAddress,
                person: { ...person, email: null },
                store,
            });

            // Assert
            expect(result).toEqual({
                errorCode: eauthSignInErrorCodes.emailMissing,
                isSuccess: false,
            });
            expect(store.createdUsers).toEqual([]);
        });

        it("refuses an existing user with neither a membership nor an acceptable invitation", async () => {
            // Arrange
            const existingUser: EauthUserRecord = {
                culture: "bg",
                email: "unlinked@example.invalid",
                id: "55555555-5555-7555-8555-555555555555",
                uniqueIdentificationNumberHash:
                    getUniqueIdentificationNumberHash(
                        uniqueIdentificationNumber,
                    ),
            };
            const store = createTestStore({ userByHash: existingUser });

            // Act
            const result = await resolveEauthUser({
                invitationId: linkedInvitationId,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(result).toEqual({
                errorCode: eauthSignInErrorCodes.organizationAccessRequired,
                isSuccess: false,
            });
        });

        it("refuses a first sign-in without an acceptable invitation", async () => {
            // Arrange
            const store = createTestStore();

            // Act
            const result = await resolveEauthUser({
                invitationId: null,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(result).toEqual({
                errorCode: eauthSignInErrorCodes.organizationAccessRequired,
                isSuccess: false,
            });
            expect(store.createdUsers).toEqual([]);
            expect(store.linkedAccounts).toEqual([]);
            expect(applicationLogService.log).not.toHaveBeenCalled();
        });

        it("refuses a first sign-in whose return url carries an invitation that is no longer acceptable", async () => {
            // Arrange
            const store = createTestStore();

            // Act
            const result = await resolveEauthUser({
                invitationId: linkedInvitationId,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(result).toEqual({
                errorCode: eauthSignInErrorCodes.organizationAccessRequired,
                isSuccess: false,
            });
            expect(store.invitationIdLookups).toEqual([linkedInvitationId]);
            expect(store.createdUsers).toEqual([]);
        });

        it("refuses an email address already held by another person", async () => {
            // Arrange
            const store = createTestStore({
                hasAcceptableInvitationById: true,
                userByEmail: {
                    culture: "bg",
                    email: "ivan@example.invalid",
                    id: "33333333-3333-7333-8333-333333333333",
                    uniqueIdentificationNumberHash: null,
                },
            });

            // Act
            const result = await resolveEauthUser({
                invitationId: linkedInvitationId,
                ipAddress,
                person,
                store,
            });

            // Assert
            expect(result).toEqual({
                errorCode: eauthSignInErrorCodes.emailAlreadyUsed,
                isSuccess: false,
            });
            expect(store.createdUsers).toEqual([]);
        });
    });
});

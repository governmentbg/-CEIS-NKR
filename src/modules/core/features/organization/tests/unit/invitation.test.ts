import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { invitationStatus } from "@/building-blocks/domain/invitation-status";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { InvitationCreatedEvent } from "../../domain/domain-events";
import { Invitation, type InvitationProps } from "../../domain/invitation";

const invitationExpiresInMilliseconds = 14 * 24 * 60 * 60 * 1000;

function buildInvitation(overrides: Partial<InvitationProps> = {}): Invitation {
    return new Invitation({
        id: "11111111-1111-7111-8111-111111111111",
        email: "invitee@example.test",
        inviterId: "22222222-2222-7222-8222-222222222222",
        organizationId: "33333333-3333-7333-8333-333333333333",
        role: "member",
        status: "pending",
        expiresAt: new Date("2026-06-26T00:00:00.000Z"),
        ...overrides,
    });
}

describe("Invitation.create", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("success", () => {
        it("lowercases the email and sets the pending status", () => {
            // Arrange
            const email = "Invitee@Example.TEST";
            const inviterId = "22222222-2222-7222-8222-222222222222";
            const organizationId = "33333333-3333-7333-8333-333333333333";
            const role = "member";

            // Act
            const result = Invitation.create({
                email,
                inviterId,
                organizationId,
                role,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.invitation.email).toBe(email.toLowerCase());
            expect(result.value.invitation.inviterId).toBe(inviterId);
            expect(result.value.invitation.organizationId).toBe(organizationId);
            expect(result.value.invitation.role).toBe(role);
            expect(result.value.invitation.status).toBe("pending");
        });

        it("sets expiresAt fourteen days from now", () => {
            // Arrange
            const now = new Date("2026-06-12T10:00:00.000Z");
            vi.setSystemTime(now);

            // Act
            const result = Invitation.create({
                email: "invitee@example.test",
                inviterId: "22222222-2222-7222-8222-222222222222",
                organizationId: "33333333-3333-7333-8333-333333333333",
                role: null,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.invitation.expiresAt).toEqual(
                new Date(now.getTime() + invitationExpiresInMilliseconds),
            );
        });

        it("emits InvitationCreatedEvent carrying the generated invitation id", () => {
            // Arrange
            const email = "invitee@example.test";

            // Act
            const result = Invitation.create({
                email,
                inviterId: "22222222-2222-7222-8222-222222222222",
                organizationId: "33333333-3333-7333-8333-333333333333",
                role: null,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.type).toBe(
                InvitationCreatedEvent.type,
            );
            expect(result.value.domainEvents[0]?.payload).toEqual({
                invitationId: result.value.invitation.id,
            });
        });
    });
});

describe("Invitation.canBeAccepted", () => {
    describe("success", () => {
        it("returns true for a pending invitation that has not expired", () => {
            // Arrange
            const now = new Date("2026-06-12T10:00:00.000Z");
            const invitation = buildInvitation({
                status: "pending",
                expiresAt: new Date("2026-06-26T00:00:00.000Z"),
            });

            // Act
            const result = invitation.canBeAccepted(now);

            // Assert
            expect(result).toBe(true);
        });

        it("returns true for a pending invitation expiring exactly now", () => {
            // Arrange
            const now = new Date("2026-06-12T10:00:00.000Z");
            const invitation = buildInvitation({
                status: "pending",
                expiresAt: new Date(now),
            });

            // Act
            const result = invitation.canBeAccepted(now);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for a pending invitation that has expired", () => {
            // Arrange
            const now = new Date("2026-06-12T10:00:00.000Z");
            const invitation = buildInvitation({
                status: "pending",
                expiresAt: new Date("2026-06-12T09:59:59.999Z"),
            });

            // Act
            const result = invitation.canBeAccepted(now);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for an invitation that is not pending", () => {
            // Arrange
            const now = new Date("2026-06-12T10:00:00.000Z");
            const invitation = buildInvitation({
                status: "accepted",
                expiresAt: new Date("2026-06-26T00:00:00.000Z"),
            });

            // Act
            const result = invitation.canBeAccepted(now);

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("Invitation.accept", () => {
    describe("success", () => {
        it("moves a pending invitation to the accepted status and returns the invited role", () => {
            // Arrange
            const now = new Date("2026-06-12T10:00:00.000Z");
            const role = "organization_officer";
            const invitation = buildInvitation({
                role,
                status: invitationStatus.pending,
                expiresAt: new Date("2026-06-26T00:00:00.000Z"),
            });

            // Act
            const result = invitation.accept(now);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ role });
            expect(invitation.status).toBe(invitationStatus.accepted);
        });
    });

    describe("failure", () => {
        it("rejects an expired invitation and keeps it pending", () => {
            // Arrange
            const now = new Date("2026-06-12T10:00:00.000Z");
            const invitation = buildInvitation({
                status: invitationStatus.pending,
                expiresAt: new Date("2026-06-12T09:59:59.999Z"),
            });

            // Act
            const result = invitation.accept(now);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(invitation.status).toBe(invitationStatus.pending);
        });

        it("rejects a canceled invitation and keeps its status", () => {
            // Arrange
            const now = new Date("2026-06-12T10:00:00.000Z");
            const invitation = buildInvitation({
                status: invitationStatus.canceled,
                expiresAt: new Date("2026-06-26T00:00:00.000Z"),
            });

            // Act
            const result = invitation.accept(now);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(invitation.status).toBe(invitationStatus.canceled);
        });

        it("rejects a pending invitation that carries no role", () => {
            // Arrange
            const now = new Date("2026-06-12T10:00:00.000Z");
            const invitation = buildInvitation({
                role: null,
                status: invitationStatus.pending,
                expiresAt: new Date("2026-06-26T00:00:00.000Z"),
            });

            // Act
            const result = invitation.accept(now);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(invitation.status).toBe(invitationStatus.pending);
        });
    });
});

describe("Invitation.cancel", () => {
    describe("success", () => {
        it("moves a pending invitation to the canceled status", () => {
            // Arrange
            const invitation = buildInvitation({ status: "pending" });

            // Act
            const result = invitation.cancel();

            // Assert
            expectSuccessResult(result);
            expect(invitation.status).toBe("canceled");
        });
    });

    describe("failure", () => {
        it("rejects cancelling an already accepted invitation and keeps its status", () => {
            // Arrange
            const acceptedStatus = "accepted";
            const invitation = buildInvitation({ status: acceptedStatus });

            // Act
            const result = invitation.cancel();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(invitation.status).toBe(acceptedStatus);
        });
    });
});

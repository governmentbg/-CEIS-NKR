import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/emails", () => ({
    getEmailService: vi.fn(),
}));
vi.mock("../../infrastructure/organization-read-only-repository", () => ({
    organizationReadOnlyRepository: {
        findInvitationById: vi.fn(),
    },
}));
vi.mock("../../application/emails/organization-invitation-email", () => ({
    createOrganizationInvitationEmail: vi.fn(),
}));

import { invitationStatus } from "@/building-blocks/domain/invitation-status";
import { getEmailService } from "@/building-blocks/infrastructure/emails";
import { InvitationCreatedSendEmail } from "../../application/domain-event-handlers/invitation-created-send-email";
import { createOrganizationInvitationEmail } from "../../application/emails/organization-invitation-email";
import { Invitation } from "../../domain/invitation";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";

const findInvitationMock = vi.mocked(
    organizationReadOnlyRepository.findInvitationById,
);
const createEmailMock = vi.mocked(createOrganizationInvitationEmail);
const getEmailServiceMock = vi.mocked(getEmailService);

const invitationId = "11111111-1111-7111-8111-111111111111";
const userId = "22222222-2222-7222-8222-222222222222";
const organizationId = "33333333-3333-7333-8333-333333333333";
const invitationEmail = "officer@example.com";
const organizationName = "Община Тестова";
const email = { to: invitationEmail, subject: "Покана" };
const dayInMilliseconds = 24 * 60 * 60 * 1000;

const event = {
    type: "core.organization.invitation-created",
    payload: { invitationId },
} as never;

const sendEmailMock = vi.fn();

function createInvitationDetails({
    status = invitationStatus.pending,
    expiresAt = new Date(Date.now() + dayInMilliseconds),
}: {
    readonly status?: string;
    readonly expiresAt?: Date;
} = {}) {
    return {
        invitation: new Invitation({
            id: invitationId,
            email: invitationEmail,
            inviterId: userId,
            organizationId,
            role: "organization_officer",
            status,
            expiresAt,
        }),
        organizationName,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    sendEmailMock.mockReset();
    getEmailServiceMock.mockReturnValue({ sendEmail: sendEmailMock } as never);
    createEmailMock.mockResolvedValue(email as never);
});

describe("InvitationCreatedSendEmail", () => {
    describe("success", () => {
        it("sends the invitation email built from a pending invitation's details", async () => {
            // Arrange
            findInvitationMock.mockResolvedValue(createInvitationDetails());

            // Act
            await InvitationCreatedSendEmail.handle(event);

            // Assert
            expect(createEmailMock).toHaveBeenCalledWith({
                invitationEmail,
                invitationId,
                organizationName,
            });
            expect(sendEmailMock).toHaveBeenCalledWith(email);
        });

        it.each([invitationStatus.canceled, invitationStatus.accepted])(
            "sends nothing for an invitation that is %s",
            async (status) => {
                // Arrange
                findInvitationMock.mockResolvedValue(
                    createInvitationDetails({ status }),
                );

                // Act
                await InvitationCreatedSendEmail.handle(event);

                // Assert
                expect(createEmailMock).not.toHaveBeenCalled();
                expect(sendEmailMock).not.toHaveBeenCalled();
            },
        );

        it("sends nothing for a pending invitation that has expired", async () => {
            // Arrange
            const expiresAt = new Date(Date.now() - dayInMilliseconds);
            findInvitationMock.mockResolvedValue(
                createInvitationDetails({ expiresAt }),
            );

            // Act
            await InvitationCreatedSendEmail.handle(event);

            // Assert
            expect(createEmailMock).not.toHaveBeenCalled();
            expect(sendEmailMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("throws when the invitation cannot be found", async () => {
            // Arrange
            findInvitationMock.mockResolvedValue(null);

            // Act
            const handling = InvitationCreatedSendEmail.handle(event);

            // Assert
            await expect(handling).rejects.toThrow(
                `Invitation ${invitationId} could not be found.`,
            );
            expect(sendEmailMock).not.toHaveBeenCalled();
        });
    });
});

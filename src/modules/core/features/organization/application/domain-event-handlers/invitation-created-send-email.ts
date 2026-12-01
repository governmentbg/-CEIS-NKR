import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { getEmailService } from "@/building-blocks/infrastructure/emails";
import {
    type InvitationCreatedEvent,
    InvitationCreatedEvent as InvitationCreatedEventDefinition,
} from "../../domain/domain-events";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";
import { createOrganizationInvitationEmail } from "../emails/organization-invitation-email";

export const InvitationCreatedSendEmail = {
    eventType: InvitationCreatedEventDefinition.type,
    name: "core.organization.invitation-created-send-email",
    async handle(event: InvitationCreatedEvent): Promise<void> {
        const details = await organizationReadOnlyRepository.findInvitationById(
            event.payload.invitationId,
        );

        if (!details) {
            throw new Error(
                `Invitation ${event.payload.invitationId} could not be found.`,
            );
        }

        const { invitation, organizationName } = details;

        if (!invitation.canBeAccepted()) {
            return;
        }

        const email = await createOrganizationInvitationEmail({
            invitationEmail: invitation.email,
            invitationId: invitation.id,
            organizationName,
        });

        await getEmailService().sendEmail(email);
    },
} satisfies DomainEventHandler<InvitationCreatedEvent>;

import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { InvitationCreatedSendEmail as invitationCreatedSendEmail } from "./invitation-created-send-email";

export const organizationDomainEventHandlers = [
    invitationCreatedSendEmail,
] satisfies readonly DomainEventHandler[];

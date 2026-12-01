import { procedurePublicationDomainEventHandlers } from "./features/procedure-publication";

export const proceduresDomainEventHandlers = [
    ...procedurePublicationDomainEventHandlers,
] as const;

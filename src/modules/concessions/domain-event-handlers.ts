import { concessionDomainEventHandlers } from "./features/concession";
import { concessionExecutionInfoDomainEventHandlers } from "./features/concession-execution-info";
import { concessionPublicationDomainEventHandlers } from "./features/concession-publication";

export const concessionsDomainEventHandlers = [
    ...concessionDomainEventHandlers,
    ...concessionPublicationDomainEventHandlers,
    ...concessionExecutionInfoDomainEventHandlers,
] as const;

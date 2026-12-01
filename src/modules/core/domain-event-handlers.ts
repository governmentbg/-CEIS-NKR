import { concedentDomainEventHandlers } from "./features/concedent";
import { organizationDomainEventHandlers } from "./features/organization";
import { userDomainEventHandlers } from "./features/user";

export const coreDomainEventHandlers = [
    ...organizationDomainEventHandlers,
    ...userDomainEventHandlers,
    ...concedentDomainEventHandlers,
] as const;

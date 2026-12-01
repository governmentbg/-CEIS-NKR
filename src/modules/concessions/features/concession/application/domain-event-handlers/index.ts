import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { CreateConcessionFromProcedure as createConcessionFromProcedure } from "./create-concession-from-procedure";

export const concessionDomainEventHandlers = [
    createConcessionFromProcedure,
] satisfies readonly DomainEventHandler[];

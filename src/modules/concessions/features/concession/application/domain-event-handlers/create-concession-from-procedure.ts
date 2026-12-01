import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    applicationLogActorContext,
    applicationLogModuleType,
    applicationLogOperationType,
    logCurrentUserOperation,
} from "@/building-blocks/application-log";
import {
    getProcedureConcessionSeed,
    type ProcedureCompletedEvent,
    ProcedureCompletedEvent as ProcedureCompletedEventDefinition,
} from "@/modules/procedures/contract";
import { Concession } from "../../domain/concession";
import { concessionRepository } from "../../infrastructure/concession-repository";

// The concession a completed procedure produces. `procedures` may not import
// `concessions` and a contract may expose only read-only services, so the
// completion arrives as a domain event carrying the id alone and the prefill is
// read back through the procedures contract. Creation is therefore asynchronous:
// the concession appears a beat after the procedure completes, not in the same
// request.
//
// No transaction is opened here — the worker has already opened one before
// running handlers — and the handler name is its durable idempotency key. The
// existing-concession guard covers a redelivery that arrives as a fresh job,
// which the `@unique` procedureId would otherwise turn into a write conflict.
export const CreateConcessionFromProcedure = {
    eventType: ProcedureCompletedEventDefinition.type,
    name: "concessions.concession.create-concession-from-procedure",
    async handle(event: ProcedureCompletedEvent): Promise<void> {
        const { procedureId } = event.payload;

        const [existingConcession, seed] = await Promise.all([
            concessionRepository.findByProcedureId(procedureId),
            getProcedureConcessionSeed(procedureId),
        ]);

        if (existingConcession) {
            return;
        }

        if (!seed) {
            throw new Error(
                `Procedure ${procedureId} completed without data to seed a concession from.`,
            );
        }

        const createResult = Concession.createFromProcedure(seed);
        if (!createResult.isSuccess) {
            throw new Error(
                `Failed to create the concession of procedure ${procedureId}: ${createResult.error.messageKeyword}`,
            );
        }

        await concessionRepository.create(createResult.value.concession);

        await logMintToAuditTrail({
            actorUserId: seed.completedByUserId,
            concessionId: createResult.value.concession.id,
            procedureId,
        });
    },
} satisfies DomainEventHandler<ProcedureCompletedEvent>;

// The mint runs in the worker, where there is no request session to read an
// actor from, so it is attributed to the operator who completed the procedure —
// the act this mint carries out. A procedure with no recorded completer is
// logged as nothing rather than failing the mint: the audit entry is a record
// of the operation, not a precondition for it.
async function logMintToAuditTrail(input: {
    readonly actorUserId: string | null;
    readonly concessionId: string;
    readonly procedureId: string;
}): Promise<void> {
    if (input.actorUserId === null) {
        return;
    }

    await applicationLogActorContext.runWithActor(
        { userId: input.actorUserId, ipAddress: null },
        () =>
            logCurrentUserOperation({
                moduleType: applicationLogModuleType.concession,
                operationType: applicationLogOperationType.createConcession,
                context: {
                    concessionId: input.concessionId,
                    procedureId: input.procedureId,
                },
            }),
    );
}

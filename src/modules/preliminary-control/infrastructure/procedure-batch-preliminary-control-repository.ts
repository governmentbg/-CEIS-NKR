import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ProcedureBatchPreliminaryControl } from "../domain/procedure-batch-preliminary-control";

export const procedureBatchPreliminaryControlRepository = {
    // Takes the control row's lock before reading it, so every write to a
    // control and its document versions is serialized. Only meaningful inside a
    // transaction, which is what holds the lock until the commit.
    async findByIdForUpdate(
        id: string,
    ): Promise<ProcedureBatchPreliminaryControl | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "procedure_batch_preliminary_control"
            WHERE "id" = ${id}::uuid FOR UPDATE
        `;
        if (rows.length === 0) {
            return null;
        }

        const row =
            await getDatabaseClient().procedureBatchPreliminaryControl.findUnique(
                { where: { id } },
            );

        return row ? new ProcedureBatchPreliminaryControl(row) : null;
    },

    async findById(
        id: string,
    ): Promise<ProcedureBatchPreliminaryControl | null> {
        const row =
            await getDatabaseClient().procedureBatchPreliminaryControl.findUnique(
                { where: { id } },
            );

        return row ? new ProcedureBatchPreliminaryControl(row) : null;
    },

    async create(control: ProcedureBatchPreliminaryControl): Promise<void> {
        await getDatabaseClient().procedureBatchPreliminaryControl.create({
            data: {
                id: control.id,
                name: control.name,
            } satisfies OmitAuditFields<Prisma.ProcedureBatchPreliminaryControlUncheckedCreateInput> as Prisma.ProcedureBatchPreliminaryControlUncheckedCreateInput,
        });
    },

    async update(control: ProcedureBatchPreliminaryControl): Promise<void> {
        await getDatabaseClient().procedureBatchPreliminaryControl.update({
            where: { id: control.id },
            data: { name: control.name },
        });
    },

    async delete(id: string): Promise<void> {
        await getDatabaseClient().procedureBatchPreliminaryControl.delete({
            where: { id },
        });
    },
};

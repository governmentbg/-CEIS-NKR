import "server-only";

import { uuIdSchema } from "@/building-blocks/application/validation";
import type { ProcedureBatchPreliminaryControlDocumentType } from "../../domain/procedure-batch-preliminary-control-document-type";
import type { PreliminaryControlDocumentView } from "../../infrastructure/models";
import { preliminaryControlReadOnlyRepository } from "../../infrastructure/preliminary-control-read-only-repository";

export async function getPreliminaryControlDocumentView(input: {
    readonly controlId: string;
    readonly type: ProcedureBatchPreliminaryControlDocumentType;
}): Promise<PreliminaryControlDocumentView | null> {
    if (!uuIdSchema.safeParse(input.controlId).success) {
        return null;
    }

    return preliminaryControlReadOnlyRepository.findDocumentView(
        input.controlId,
        input.type,
    );
}

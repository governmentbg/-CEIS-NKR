import "server-only";

import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import type { Procedure } from "../../procedure";
import { procedurePublicationReadOnlyRepository } from "../infrastructure/procedure-publication-read-only-repository";
import { createProcedureBindingResolver } from "./procedure-binding-resolver";

export async function syncPublicationForm(procedure: Procedure): Promise<void> {
    const link = await procedurePublicationReadOnlyRepository.findByProcedureId(
        procedure.id,
    );

    if (!link) {
        return;
    }

    await publicationFormService.syncBoundValues(
        link.publicationFormId,
        createProcedureBindingResolver(procedure),
    );
}

import "server-only";

import { getProcedure, type Procedure } from "../../procedure";
import type { ProcedurePublicationKind } from "../domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../infrastructure/procedure-publication-read-only-repository";

export interface PublicationActionTarget {
    readonly procedure: Procedure;
    readonly procedurePublicationId: string;
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly kind: ProcedurePublicationKind;
}

export async function loadPublicationForAction(
    procedurePublicationId: string,
): Promise<PublicationActionTarget | null> {
    const link = await procedurePublicationReadOnlyRepository.findById(
        procedurePublicationId,
    );
    if (!link) {
        return null;
    }

    const procedure = await getProcedure(link.procedureId);
    if (!procedure) {
        return null;
    }

    return {
        procedure,
        procedurePublicationId: link.id,
        publicationFormId: link.publicationFormId,
        formKey: link.formKey,
        kind: link.kind,
    };
}

import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    type PublicationFormStatus,
    type PublicationFormVisualModel,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { getProcedure, type Procedure } from "../../procedure";
import { ProcedureStatus } from "../../procedure/domain/procedure-status";
import { procedurePublicationReadOnlyRepository } from "../infrastructure/procedure-publication-read-only-repository";
import { createProcedureBindingResolver } from "./procedure-binding-resolver";
import {
    type ProcedureOpeningNoticeAvailability,
    resolveProcedureOpeningNoticeForm,
} from "./resolve-procedure-opening-notice-form";

export interface ProcedurePublicationView {
    readonly procedure: Pick<
        Procedure,
        | "id"
        | "concedentOrganizationId"
        | "concessionName"
        | "status"
        | "isAboveEuropeanThreshold"
        | "isMigrated"
    >;
    readonly canCreatePublication: boolean;
    readonly publication: {
        readonly procedurePublicationId: string;
        readonly status: PublicationFormStatus;
        readonly model: PublicationFormVisualModel;
        readonly publicationNumber: string | null;
    } | null;
    // What the create affordance offers while there is no publication yet: one
    // form, or two the officer chooses between.
    readonly openingNoticeAvailability: ProcedureOpeningNoticeAvailability;
}

export async function getProcedurePublicationView(
    procedureId: string,
    procedurePublicationId?: string,
): Promise<Result<ProcedurePublicationView>> {
    const procedure = await getProcedure(procedureId);

    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const procedureView = {
        id: procedure.id,
        concedentOrganizationId: procedure.concedentOrganizationId,
        concessionName: procedure.concessionName,
        status: procedure.status,
        isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
        isMigrated: procedure.isMigrated,
    };
    const canCreatePublication =
        !procedure.isAmendment && procedure.status === ProcedureStatus.Draft;

    const openingNoticeAvailability =
        resolveProcedureOpeningNoticeForm(procedure);
    const link = await resolvePublicationLink(
        procedure,
        procedurePublicationId,
    );

    if (!link) {
        return success({
            procedure: procedureView,
            canCreatePublication,
            publication: null,
            openingNoticeAvailability,
        });
    }

    // Bind live procedure values only for the procedure's own editable draft
    // (its concession notice or its corrigendum). A published notice read
    // through an amendment renders verbatim — the amendment's edits must never
    // overlay what was already published.
    const ownsDraft = link.procedureId === procedure.id;
    const editing = await publicationFormService.getFormForEditing(
        link.publicationFormId,
        ownsDraft ? createProcedureBindingResolver(procedure) : undefined,
    );

    if (!editing.isSuccess) {
        return editing;
    }

    return success({
        procedure: procedureView,
        canCreatePublication,
        publication: {
            procedurePublicationId: link.id,
            status: editing.value.status,
            model: editing.value.model,
            publicationNumber: link.publicationNumber,
        },
        openingNoticeAvailability,
    });
}

interface ResolvedPublicationLink {
    readonly id: string;
    readonly procedureId: string;
    readonly publicationFormId: string;
    readonly publicationNumber: string | null;
}

// Resolves which publication the view renders. When a specific publication is
// requested (the section page opening a notice or corrigendum from the URL) it
// is looked up by id and admitted only if it belongs to this procedure or to
// the procedure whose publication history it reads (the original, when viewing
// an amendment). With no id, it falls back to the owning procedure's notice.
async function resolvePublicationLink(
    procedure: Procedure,
    procedurePublicationId: string | undefined,
): Promise<ResolvedPublicationLink | null> {
    if (!procedurePublicationId) {
        const link =
            await procedurePublicationReadOnlyRepository.findByProcedureId(
                procedure.publicationOwningProcedureId,
            );

        return link
            ? {
                  id: link.id,
                  procedureId: procedure.publicationOwningProcedureId,
                  publicationFormId: link.publicationFormId,
                  publicationNumber: link.publicationNumber,
              }
            : null;
    }

    const link = await procedurePublicationReadOnlyRepository.findById(
        procedurePublicationId,
    );

    if (
        !link ||
        (link.procedureId !== procedure.id &&
            link.procedureId !== procedure.publicationOwningProcedureId)
    ) {
        return null;
    }

    return link;
}

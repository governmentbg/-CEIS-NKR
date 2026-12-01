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
import { type Concession, getConcession } from "../../../concession";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { createConcessionBindingResolver } from "../concession-binding-resolver";

export interface ConcessionPublicationView {
    readonly concession: Pick<
        Concession,
        "id" | "concedentOrganizationId" | "concessionName" | "status" | "law"
    >;
    readonly publication: {
        readonly concessionPublicationId: string;
        readonly formKey: string;
        readonly status: PublicationFormStatus;
        readonly model: PublicationFormVisualModel;
        readonly publicationNumber: string | null;
    } | null;
}

export async function getConcessionPublicationView(
    concessionId: string,
    concessionPublicationId: string,
): Promise<Result<ConcessionPublicationView>> {
    const concession = await getConcession(concessionId);

    if (!concession) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    const concessionView = {
        id: concession.id,
        concedentOrganizationId: concession.concedentOrganizationId,
        concessionName: concession.concessionName,
        status: concession.status,
        law: concession.law,
    };

    const link = await concessionPublicationReadOnlyRepository.findById(
        concessionPublicationId,
    );

    // A publication is reachable from the concession it belongs to and, through
    // the amendment self-relation, from the amendment reading its original's
    // notice history. Anything else is reported as absent rather than rendered,
    // so one concession's notice can never appear inside an unrelated
    // concession's shell.
    const isOwnPublication =
        link !== null && link.concessionId === concession.id;
    const isOriginalsPublication =
        link !== null &&
        link.concessionId === concession.amendmentOfConcessionId;

    if (!isOwnPublication && !isOriginalsPublication) {
        return success({ concession: concessionView, publication: null });
    }

    // Bound values overlay the stored answers with live register data, so the
    // notice resolves against the concession it belongs to: the original's
    // notice read through an amendment must show the original's values, not the
    // amendment's draft edits.
    const bindingConcession = isOwnPublication
        ? concession
        : await getConcession(link.concessionId);

    if (!bindingConcession) {
        return success({ concession: concessionView, publication: null });
    }

    const editing = await publicationFormService.getFormForEditing(
        link.publicationFormId,
        createConcessionBindingResolver(bindingConcession),
    );

    if (!editing.isSuccess) {
        return editing;
    }

    return success({
        concession: concessionView,
        publication: {
            concessionPublicationId: link.id,
            formKey: link.formKey,
            status: editing.value.status,
            model: editing.value.model,
            publicationNumber: link.publicationNumber,
        },
    });
}

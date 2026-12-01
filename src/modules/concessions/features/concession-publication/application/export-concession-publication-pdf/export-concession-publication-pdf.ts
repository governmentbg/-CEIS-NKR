import "server-only";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import {
    type PublicationFormPdfExport,
    publicationFormReadOnlyRepository,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { createConcessionBindingResolver } from "../concession-binding-resolver";
import { concessionPublicationFormTitleKeyword } from "../concession-publication-form-title-keyword";
import type { ConcessionPublicationActionTarget } from "../load-publication-for-action";

export async function exportConcessionPublicationPdf(
    target: ConcessionPublicationActionTarget,
): Promise<Result<PublicationFormPdfExport>> {
    const form = await publicationFormReadOnlyRepository.findById(
        target.publicationFormId,
    );

    if (!form) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    return publicationFormService.exportPdf({
        publicationFormId: target.publicationFormId,
        titleKeyword: concessionPublicationFormTitleKeyword(form.formKey),
        // The publication's own concession, so the document carries the same
        // live concession values the editor shows and a submission would send.
        // An amendment notice resolves against the amendment working copy,
        // which is what its draft describes until apply-back.
        resolver: createConcessionBindingResolver(target.concession),
    });
}

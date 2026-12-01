import "server-only";

import { cache } from "react";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import {
    isInternalOnlyPublicationFormKey,
    PublicationFormStatus,
} from "@/building-blocks/publication-forms-shared";
import { validateConcessionDocuments } from "../../../concession-documents";
import {
    getConcessionAwaitingGazetteConfirmation,
    getConcessionPublicationNav,
    getConcessionPublicationSubmitState,
} from "../../../concession-publication";
import { ConcessionStatus } from "../../domain/concession-status";
import { getAmendmentDocumentsValidation } from "../get-amendment-documents-validation/get-amendment-documents-validation";
import { getAmendmentTermContext } from "../get-amendment-term-context/get-amendment-term-context";
import { getConcession } from "../get-concession/get-concession";
import { getConcessionAmendmentView } from "../get-concession-amendment-view/get-concession-amendment-view";
import {
    type ConcessionStepCompletion,
    resolveConcessionStepCompletion,
} from "./concession-step-completion-rules";

const requiredPermission = {
    concessions: [authorizationPermissions.concessions.manage],
} as const;

// The completion marker of every entry in the concession step navigation,
// derived from the same readers the publish gates run so the menu and the
// publish checklist never disagree. Memoized per request because the workspace
// layout and the pages it wraps render in one pass, and authorizes on its own
// because the layout calls it before any page has. Publication form states come
// from the forms themselves rather than the ConcessionPublication mirror, which
// a queued handler updates and which therefore trails a validation the officer
// just ran. The documents gate is the amendment's own inside an amendment: its
// copies of the original's documents would satisfy the per-law set trivially,
// while what it must actually attach is what its publish gate checks.
export const getConcessionStepCompletion = cache(
    async (concessionId: string): Promise<ConcessionStepCompletion | null> => {
        const concession = await getConcession(concessionId);

        if (!concession) {
            return null;
        }

        await authorizationService.requirePermissions({
            organizationId: concession.concedentOrganizationId,
            permissions: requiredPermission,
        });

        const [
            publicationNavs,
            ownPublicationForm,
            amendmentView,
            documentsValidation,
            awaitingGazetteConfirmation,
            amendmentTermContext,
        ] = await Promise.all([
            getConcessionPublicationNav(concessionId),
            getConcessionPublicationSubmitState(concession),
            getConcessionAmendmentView(concessionId),
            concession.isAmendment
                ? getAmendmentDocumentsValidation(concession)
                : validateConcessionDocuments(concessionId, concession.law),
            getConcessionAwaitingGazetteConfirmation(concession),
            getAmendmentTermContext(concession),
        ]);

        return resolveConcessionStepCompletion({
            concessionStatus: concession.status,
            isAmendment: concession.isAmendment,
            isBasicDataComplete:
                concession.validateForPublication(amendmentTermContext)
                    .isSuccess,
            hasOwnPublicationForm: ownPublicationForm.isSuccess,
            publicationForms: publicationNavs.flatMap((nav) =>
                nav.status === null
                    ? []
                    : [
                          {
                              publicationId: nav.publicationId,
                              status: nav.status,
                          },
                      ],
            ),
            areDocumentsComplete: documentsValidation.isSuccess,
            areDocumentsLockedByAmendment:
                amendmentView.kind === "original" &&
                amendmentView.existingAmendmentId !== null,
            isAwaitingGazetteConfirmation: awaitingGazetteConfirmation !== null,
            isAwaitingCompanionPublication:
                concession.status === ConcessionStatus.PendingPublication &&
                ownPublicationForm.isSuccess &&
                ownPublicationForm.value.forms.length > 1 &&
                ownPublicationForm.value.forms.some(
                    (form) =>
                        isInternalOnlyPublicationFormKey(form.formKey) &&
                        publicationNavs.some(
                            (nav) =>
                                nav.publicationId ===
                                    form.concessionPublicationId &&
                                nav.status === PublicationFormStatus.Submitted,
                        ),
                ),
        });
    },
);

export type { ConcessionStepCompletion };

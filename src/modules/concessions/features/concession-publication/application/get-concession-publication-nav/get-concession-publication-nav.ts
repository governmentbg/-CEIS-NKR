import "server-only";

import { cache } from "react";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import {
    isInternalOnlyPublicationFormKey,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    type PublicationFormNavView,
    publicationFormStatusKeyword,
} from "@/building-blocks/publication-forms-shared/presentation";
import { getConcession } from "../../../concession";
import type { ConcessionPublicationListRow } from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationFormTitleKeyword } from "../concession-publication-form-title-keyword";
import { resolveConcessionPublicationLinks } from "../resolve-concession-publication-links";

const requiredPermission = {
    concessions: [authorizationPermissions.concessions.manage],
} as const;

// Cached per request so repeated renders in one pass do not reload the link rows
// plus each form outline (answers JSON + visibility evaluation). Authorizes on
// its own because the workspace layout calls it, which no page has authorized by
// the time it runs.
//
// An amendment navigates the original's published notices as well as the one it
// owns, so the nav resolves the publication-owning concession the same way the
// publication list does.
export const getConcessionPublicationNav = cache(
    async (
        concessionId: string,
    ): Promise<readonly PublicationFormNavView[]> => {
        const concession = await getConcession(concessionId);

        if (!concession) {
            return [];
        }

        await authorizationService.requirePermissions({
            organizationId: concession.concedentOrganizationId,
            permissions: requiredPermission,
        });

        const { links } = await resolveConcessionPublicationLinks(concession);

        if (links.length === 0) {
            return [];
        }

        return Promise.all(links.map(toNavView));
    },
);

async function toNavView(
    link: ConcessionPublicationListRow,
): Promise<PublicationFormNavView> {
    const outline = await publicationFormService.getFormOutline(
        link.publicationFormId,
    );

    if (!outline.isSuccess) {
        return {
            publicationId: link.id,
            formTitleKeyword: concessionPublicationFormTitleKeyword(
                link.formKey,
                link.kind,
            ),
            isAvailable: false,
            status: null,
            statusKeyword: null,
            sections: [],
        };
    }

    return {
        publicationId: link.id,
        formTitleKeyword: concessionPublicationFormTitleKeyword(
            outline.value.formKey,
            link.kind,
        ),
        isAvailable: true,
        status: outline.value.status,
        statusKeyword: publicationFormStatusKeyword(outline.value.status, {
            isInternalOnly: isInternalOnlyPublicationFormKey(
                outline.value.formKey,
            ),
        }),
        sections: outline.value.sections,
    };
}

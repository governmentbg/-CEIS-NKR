import "server-only";

import { cache } from "react";

import { str } from "@/building-blocks/application/localization";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import {
    type PublicationFormNavView,
    publicationFormStatusKeyword,
} from "@/building-blocks/publication-forms-shared/presentation";
import { getProcedure } from "../../../procedure";
import type { ProcedurePublicationListRow } from "../../infrastructure/procedure-publication-read-only-repository";
import { publicationFormTitleKeyword } from "../publication-form-title-keyword";
import { resolveProcedurePublicationLinks } from "../resolve-procedure-publication-links";

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

// Cached per request so repeated renders in one pass do not reload the link rows
// plus each form outline (answers JSON + visibility evaluation). Lists every
// publication the step navigation offers — the notice first, then corrigenda in
// creation order. An amendment reads the original's notice through the
// self-relation and appends its own in-flight corrigendum.
export const getProcedurePublicationNav = cache(
    async (procedureId: string): Promise<readonly PublicationFormNavView[]> => {
        const procedure = await getProcedure(procedureId);

        if (!procedure) {
            return [];
        }

        await authorizationService.requirePermissions({
            organizationId: procedure.concedentOrganizationId,
            permissions: requiredPermission,
        });

        const { links } = await resolveProcedurePublicationLinks(procedure);

        if (links.length === 0) {
            return [];
        }

        return Promise.all(links.map(toNavView));
    },
);

async function toNavView(
    link: ProcedurePublicationListRow,
): Promise<PublicationFormNavView> {
    const outline = await publicationFormService.getFormOutline(
        link.publicationFormId,
    );

    if (!outline.isSuccess) {
        return {
            publicationId: link.id,
            formTitleKeyword: str.procedures.detail.nav.publicationForm,
            isAvailable: false,
            status: null,
            statusKeyword: null,
            sections: [],
        };
    }

    return {
        publicationId: link.id,
        formTitleKeyword: publicationFormTitleKeyword(
            outline.value.formKey,
            link.kind,
        ),
        isAvailable: true,
        status: outline.value.status,
        statusKeyword: publicationFormStatusKeyword(outline.value.status),
        sections: outline.value.sections,
    };
}

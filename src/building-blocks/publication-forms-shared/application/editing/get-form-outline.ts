import "server-only";

import { keywords } from "../../../domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../domain/result";
import {
    type PublicationFormSchema,
    selectVisibleRootSections,
} from "../../domain";
import type { PublicationFormStatus } from "../../domain/publication-form-status";
import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";
import { getFormSchema } from "../catalog/get-form-schema";

export interface PublicationFormOutlineSection {
    readonly id: string;
    readonly labelKeyword: string;
    readonly pointNumber?: string;
}

export interface PublicationFormOutline {
    readonly formKey: string;
    readonly status: PublicationFormStatus;
    readonly sections: readonly PublicationFormOutlineSection[];
    readonly isMigrated: boolean;
    readonly hasExportedDocument: boolean;
}

export async function getFormOutline(
    publicationFormId: string,
): Promise<Result<PublicationFormOutline>> {
    const view =
        await publicationFormReadOnlyRepository.findById(publicationFormId);

    if (!view) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    const hasExportedDocument = view.exportedDocumentId !== null;

    // A migrated form is never rendered, so it has no sections to open, and its
    // legacy answers need not fit the schema they would be laid out by.
    if (view.isMigrated) {
        return success({
            formKey: view.formKey,
            status: view.status,
            sections: [],
            isMigrated: true,
            hasExportedDocument,
        });
    }

    let schema: PublicationFormSchema;
    try {
        schema = await getFormSchema(view.formKey, view.providerVersion);
    } catch {
        return failure({
            kind: failureKind.state,
            messageKeyword: keywords.publicationForms.errors.unknownForm,
            resource: "publicationForm",
        });
    }

    return success({
        formKey: view.formKey,
        status: view.status,
        sections: selectVisibleRootSections(schema, view.answers).map(
            (section) => ({
                id: section.id,
                labelKeyword: section.label,
                ...(section.pointNumber !== undefined
                    ? { pointNumber: section.pointNumber }
                    : {}),
            }),
        ),
        isMigrated: false,
        hasExportedDocument,
    });
}

export async function getFirstSectionId(
    publicationFormId: string,
): Promise<string | null> {
    const outline = await getFormOutline(publicationFormId);

    return outline.isSuccess ? (outline.value.sections[0]?.id ?? null) : null;
}

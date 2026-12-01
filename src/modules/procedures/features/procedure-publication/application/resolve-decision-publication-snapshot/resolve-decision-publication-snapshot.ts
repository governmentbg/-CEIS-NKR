import "server-only";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    BgPublicationFormKey,
    type PublicationFormSnapshot,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import type { Procedure } from "../../../procedure";
import type { CorrigendumNoticeDocumentationChanges } from "../../documents/procedure-corrigendum-notice-view-model";
import { ProcedurePublication } from "../../domain/procedure-publication";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";
import { createProcedureBindingResolver } from "../procedure-binding-resolver";
import { renderPreviewProcedureCorrigendumNotice } from "../procedure-corrigendum-notice/procedure-corrigendum-notice-document";
import { publicationFormDocumentTitleKeyword } from "../publication-form-title-keyword";

// Null when the procedure has nothing to snapshot yet, because the concedent has
// not created the publication. Absence is reported rather than judged here; what
// it means for a generation is the calling decision's own rule.
export type DecisionPublicationSnapshot = PublicationFormSnapshot | null;

// The publication an opening decision describes: the procedure's own concession
// notice, still being authored at the point any of the decision's documents are
// generated.
export async function resolveOpeningDecisionPublicationSnapshot(
    procedure: Procedure,
): Promise<Result<DecisionPublicationSnapshot>> {
    return resolveSnapshot(
        procedure,
        procedure.id,
        ProcedurePublicationKind.ConcessionNotice,
    );
}

// A repeat procedure has no correction notice yet, so its amendment keeps
// describing the original's published notice
// (docs/adr/0036-bg-procedure-corrigendum-notice-document.md).
export async function resolveAmendmentDecisionPublicationSnapshot(
    procedure: Procedure,
    documentation: CorrigendumNoticeDocumentationChanges,
): Promise<Result<DecisionPublicationSnapshot>> {
    const target = await resolveAmendmentDecisionPublicationTarget(procedure);

    if (
        !procedure.isAboveEuropeanThreshold &&
        target.kind === ProcedurePublicationKind.Corrigendum
    ) {
        return resolveCorrigendumNoticeSnapshot(procedure, documentation);
    }

    return resolveSnapshot(procedure, target.procedureId, target.kind);
}

// Whether there is anything for an opening decision to snapshot. Read by the
// interface so the concedent is told why generating is refused before spending a
// round trip on it.
export async function hasOpeningDecisionPublication(
    procedureId: string,
): Promise<boolean> {
    return hasPublication(
        procedureId,
        ProcedurePublicationKind.ConcessionNotice,
    );
}

// The procedure whose publication an amendment decision requires.
export async function amendmentDecisionPublicationProcedureId(
    procedure: Procedure,
): Promise<string> {
    return (await resolveAmendmentDecisionPublicationTarget(procedure))
        .procedureId;
}

// Whether there is anything for an amendment decision to snapshot.
export async function hasAmendmentDecisionPublication(
    procedure: Procedure,
): Promise<boolean> {
    const target = await resolveAmendmentDecisionPublicationTarget(procedure);

    return hasPublication(target.procedureId, target.kind);
}

interface AmendmentDecisionPublicationTarget {
    readonly procedureId: string;
    readonly kind: ProcedurePublicationKind;
}

async function resolveAmendmentDecisionPublicationTarget(
    procedure: Procedure,
): Promise<AmendmentDecisionPublicationTarget> {
    const ownCorrigendum: AmendmentDecisionPublicationTarget = {
        procedureId: procedure.id,
        kind: ProcedurePublicationKind.Corrigendum,
    };

    if (procedure.isAboveEuropeanThreshold) {
        return ownCorrigendum;
    }

    const openingNotice =
        await procedurePublicationReadOnlyRepository.findByProcedureIdAndKind(
            procedure.publicationOwningProcedureId,
            ProcedurePublicationKind.ConcessionNotice,
        );

    if (openingNotice?.formKey === BgPublicationFormKey.RepeatProcedureNotice) {
        return {
            procedureId: procedure.publicationOwningProcedureId,
            kind: ProcedurePublicationKind.ConcessionNotice,
        };
    }

    return ownCorrigendum;
}

async function resolveCorrigendumNoticeSnapshot(
    procedure: Procedure,
    documentation: CorrigendumNoticeDocumentationChanges,
): Promise<Result<DecisionPublicationSnapshot>> {
    const corrigendum =
        await procedurePublicationReadOnlyRepository.findCorrigendumByProcedureId(
            procedure.id,
        );
    const source = corrigendum
        ? await procedurePublicationReadOnlyRepository.findCorrigendumNoticeSourceById(
              corrigendum.id,
          )
        : null;

    if (!source) {
        return success(null);
    }

    if (
        !ProcedurePublication.hasCorrigendumNotice(source.formKey, source.kind)
    ) {
        return resolveSnapshot(
            procedure,
            procedure.id,
            ProcedurePublicationKind.Corrigendum,
        );
    }

    try {
        const renderResult = await renderPreviewProcedureCorrigendumNotice({
            procedure,
            corrigendum: source,
            documentation,
        });

        if (!renderResult.isSuccess) {
            return renderResult;
        }

        return success({ kind: "rendered", ...renderResult.value });
    } catch (error) {
        logger.error(
            error,
            "Rendering the corrigendum notice snapshot failed.",
            {
                procedurePublicationId: source.id,
            },
        );

        return failure({
            kind: failureKind.state,
            messageKeyword: keywords.publicationForms.errors.exportServiceError,
        });
    }
}

async function hasPublication(
    procedureId: string,
    kind: ProcedurePublicationKind,
): Promise<boolean> {
    const publication =
        await procedurePublicationReadOnlyRepository.findByProcedureIdAndKind(
            procedureId,
            kind,
        );

    return publication !== null;
}

async function resolveSnapshot(
    procedure: Procedure,
    publicationProcedureId: string,
    kind: ProcedurePublicationKind,
): Promise<Result<DecisionPublicationSnapshot>> {
    const publication =
        await procedurePublicationReadOnlyRepository.findByProcedureIdAndKind(
            publicationProcedureId,
            kind,
        );

    if (!publication) {
        return success(null);
    }

    return publicationFormService.resolveSnapshot({
        publicationFormId: publication.publicationFormId,
        titleKeyword: publicationFormDocumentTitleKeyword(
            publication.formKey,
            publication.kind,
        ),
        // Bound values are resolved against the procedure that owns the form, so
        // a form still being authored reads as the notice that would be
        // submitted. A publication belonging to another procedure — the
        // original's published notice, read by a below-threshold amendment — is
        // left alone: it is already final, and this procedure's values are not
        // its values.
        resolver:
            publicationProcedureId === procedure.id
                ? createProcedureBindingResolver(procedure)
                : undefined,
    });
}

import "server-only";

import {
    getTranslator,
    type Translator,
} from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    getFormSchema,
    type PublicationFormAnswers,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    getProcedureBasicData,
    type Procedure,
    procedureTypeLabels,
} from "../../../procedure";
import type {
    CorrigendumNoticePublicationReference,
    ProcedureCorrigendumNoticeViewModel,
} from "../../documents/procedure-corrigendum-notice-content";
import {
    buildProcedureCorrigendumNoticeViewModel,
    type CorrigendumNoticeDocumentationChanges,
} from "../../documents/procedure-corrigendum-notice-view-model";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import {
    type CorrigendumNoticeSource,
    type PublishedPublicationRecord,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";
import { createProcedureBindingResolver } from "../procedure-binding-resolver";

const corrigendumNoticeLocale: CultureType = "bg";

export interface BuildProcedureCorrigendumNoticeInput {
    readonly procedure: Procedure;
    readonly corrigendum: CorrigendumNoticeSource;
    readonly documentation: CorrigendumNoticeDocumentationChanges | null;
}

interface NoticeAnswers {
    readonly answers: PublicationFormAnswers;
    readonly providerVersion: string;
}

export async function buildPreviewProcedureCorrigendumNotice(
    input: BuildProcedureCorrigendumNoticeInput,
): Promise<Result<ProcedureCorrigendumNoticeViewModel>> {
    const answers = await publicationFormService.resolveCurrentAnswers(
        input.corrigendum.publicationFormId,
        createProcedureBindingResolver(input.procedure),
    );

    return buildFromAnswers(
        input,
        answers === null
            ? null
            : { answers, providerVersion: answers.providerVersion },
    );
}

// A published correction is rendered only from what was published: both
// notices' submitted snapshots, never the forms' current answers.
export async function buildPublishedProcedureCorrigendumNotice(
    input: BuildProcedureCorrigendumNoticeInput,
): Promise<Result<ProcedureCorrigendumNoticeViewModel>> {
    return buildFromAnswers(
        input,
        await publicationFormService.getPublishedAnswers(
            input.corrigendum.publicationFormId,
        ),
    );
}

async function buildFromAnswers(
    input: BuildProcedureCorrigendumNoticeInput,
    notice: NoticeAnswers | null,
): Promise<Result<ProcedureCorrigendumNoticeViewModel>> {
    if (notice === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.publicationForms.errors.publishedNoticeUnavailable,
        });
    }

    const owningProcedureId = input.procedure.publicationOwningProcedureId;
    const [
        schema,
        translate,
        correctedAnswers,
        publishedHistory,
        owningProcedure,
    ] = await Promise.all([
        getFormSchema(notice.answers.formKey, notice.providerVersion),
        getTranslator(corrigendumNoticeLocale),
        findCorrectedPublicationAnswers(input.corrigendum),
        procedurePublicationReadOnlyRepository.findPublishedByProcedureId(
            owningProcedureId,
        ),
        getProcedureBasicData(owningProcedureId),
    ]);

    if (!correctedAnswers.isSuccess) {
        return correctedAnswers;
    }

    return success(
        buildProcedureCorrigendumNoticeViewModel({
            schema,
            answers: notice.answers,
            correctedAnswers: correctedAnswers.value,
            translate,
            locale: corrigendumNoticeLocale,
            procedureTypeLabel: resolveProcedureTypeLabel(
                input.procedure,
                translate,
            ),
            openingNotice: findOpeningNotice(publishedHistory),
            previousCorrigenda: findPreviousCorrigenda(
                publishedHistory,
                input.corrigendum,
            ),
            registryFileNumber: owningProcedure?.publicationNumber ?? null,
            documentation: input.documentation,
        }),
    );
}

// Resolved through the corrigendum's own link rather than as the procedure's
// latest publication: after apply-back the latest is this corrigendum itself.
// A corrected publication whose answers cannot be read fails the notice rather
// than printing an empty list of changes.
async function findCorrectedPublicationAnswers(
    corrigendum: CorrigendumNoticeSource,
): Promise<Result<PublicationFormAnswers | null>> {
    if (corrigendum.correctsPublicationId === null) {
        return success(null);
    }

    const corrected = await procedurePublicationReadOnlyRepository.findById(
        corrigendum.correctsPublicationId,
    );
    const answers = corrected
        ? await publicationFormService.getCorrectionBaselineAnswers(
              corrected.publicationFormId,
          )
        : null;

    if (answers === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.publicationForms.errors.publishedNoticeUnavailable,
        });
    }

    return success(answers);
}

function resolveProcedureTypeLabel(
    procedure: Procedure,
    translate: Translator,
): string | null {
    return procedure.procedureType === null
        ? null
        : translate(procedureTypeLabels[procedure.procedureType]);
}

function findOpeningNotice(
    publishedHistory: readonly PublishedPublicationRecord[],
): CorrigendumNoticePublicationReference | null {
    const notice = publishedHistory.find(
        (publication) =>
            publication.kind === ProcedurePublicationKind.ConcessionNotice,
    );

    return notice ? toPublicationReference(notice) : null;
}

// Only corrections published before this one are listed, so a document
// rendered after further corrections still reads as it did when published.
function findPreviousCorrigenda(
    publishedHistory: readonly PublishedPublicationRecord[],
    corrigendum: CorrigendumNoticeSource,
): CorrigendumNoticePublicationReference[] {
    const { publishedAt } = corrigendum;

    return publishedHistory
        .filter(
            (publication) =>
                publication.kind === ProcedurePublicationKind.Corrigendum &&
                publication.id !== corrigendum.id &&
                (publishedAt === null || publication.publishedAt < publishedAt),
        )
        .map(toPublicationReference);
}

function toPublicationReference(
    publication: PublishedPublicationRecord,
): CorrigendumNoticePublicationReference {
    return {
        publishedAt: publication.publishedAt,
        stateGazetteIssueNumber: publication.stateGazetteIssueNumber,
        stateGazetteIssueDate: publication.stateGazetteIssueDate,
    };
}

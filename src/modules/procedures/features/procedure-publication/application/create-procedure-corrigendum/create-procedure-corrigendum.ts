import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import {
    type PreparedCorrigendumForm,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { getConcedentPublicationProfile } from "@/modules/core/contract";
import type { Procedure } from "../../../procedure";
import { ProcedurePublication } from "../../domain/procedure-publication";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import {
    type PublishedPublicationLink,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";
import { createProcedureBindingResolver } from "../procedure-binding-resolver";
import { toConcedentOrganizationSeedData } from "../publication-form-seed";
import { resolveChangedNoticeVersionIdentifier } from "./resolve-changed-notice-version-identifier";
import { resolveLegacyNoticeCorrection } from "./resolve-legacy-notice-correction";

export interface CreateProcedureCorrigendumUseCaseInput {
    readonly procedure: Procedure;
}

export interface CreateProcedureCorrigendumResult {
    readonly procedurePublicationId: string;
    readonly publicationFormId: string;
    readonly firstSectionId: string | null;
}

// Creates the corrigendum an amendment publishes its change set through: a notice
// at the previous publication's own form key with its change block filled, owned
// by the amendment while authored, referencing the procedure's most recent
// published publication (its notice, or the latest prior corrigendum —
// corrections chain off the prior version). The form is seeded from that previous
// publication's answers so every field carries forward, then the concedent
// profile and the amendment's edited business fields are re-synced on top, since
// either may have changed since the previous publication.
//
// Both notice families take this one path: what differs is the change block the
// provider overlays, and whether the family has a correction path at all.
export async function createProcedureCorrigendum(
    input: CreateProcedureCorrigendumUseCaseInput,
): Promise<Result<CreateProcedureCorrigendumResult>> {
    const { procedure } = input;

    if (!procedure.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.notAnAmendment,
        });
    }

    const [existingCorrigendum, previousPublication, concedentProfile] =
        await Promise.all([
            procedurePublicationReadOnlyRepository.findCorrigendumByProcedureId(
                procedure.id,
            ),
            procedurePublicationReadOnlyRepository.findLatestPublishedPublication(
                procedure.publicationOwningProcedureId,
            ),
            getConcedentPublicationProfile(procedure.concedentOrganizationId),
        ]);

    if (existingCorrigendum) {
        return toCorrigendumResult(
            existingCorrigendum.id,
            existingCorrigendum.publicationFormId,
        );
    }

    const prepared = previousPublication
        ? await prepareFromPreviousPublication(previousPublication)
        : prepareFromLegacyNotice(procedure);

    if (!prepared.isSuccess) {
        return prepared;
    }

    return executeInTransaction(async () => {
        const created = await publicationFormService.createCorrigendumForm(
            prepared.value.form,
        );

        if (!created.isSuccess) {
            return created;
        }

        const linkResult = ProcedurePublication.create({
            procedureId: procedure.id,
            publicationFormId: created.value.formId,
            formKey: created.value.formKey,
            kind: ProcedurePublicationKind.Corrigendum,
            correctsPublicationId: prepared.value.correctsPublicationId,
            followsLegacyNotice: prepared.value.correctsPublicationId === null,
        });

        if (!linkResult.isSuccess) {
            return linkResult;
        }

        await procedurePublicationRepository.create(linkResult.value);

        // Everything carried forward from the previous publication; refresh only
        // what may have changed since: the concedent block and the amendment's
        // edited business fields (the change block is already overlaid).
        if (concedentProfile) {
            const concedentSync =
                await publicationFormService.syncConcedentOrganization(
                    created.value.formId,
                    toConcedentOrganizationSeedData(concedentProfile),
                );

            if (!concedentSync.isSuccess) {
                return concedentSync;
            }
        }

        await publicationFormService.syncBoundValues(
            created.value.formId,
            createProcedureBindingResolver(procedure),
        );

        return toCorrigendumResult(linkResult.value.id, created.value.formId);
    });
}

interface PreparedProcedureCorrigendum {
    readonly form: PreparedCorrigendumForm;
    readonly correctsPublicationId: string | null;
}

async function prepareFromPreviousPublication(
    previousPublication: PublishedPublicationLink,
): Promise<Result<PreparedProcedureCorrigendum>> {
    // Whether a notice can be corrected at all is the publishing provider's
    // answer, asked of the form key the corrigendum would be created at — the
    // key of the publication being corrected. The award notices this register
    // also publishes have no correction path, so they stay closed here too and
    // not only in the affordance that offers one.
    if (
        !publicationFormService.supportsCorrigendum(previousPublication.formKey)
    ) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.corrigendumNotSupportedForNotice,
        });
    }

    const changedNoticeVersionIdentifier =
        (await resolveChangedNoticeVersionIdentifier(previousPublication)) ??
        (await publicationFormService.getMigratedFormReference(
            previousPublication.publicationFormId,
        ));

    if (!changedNoticeVersionIdentifier) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.corrigendumRequiresNoticeIdentity,
        });
    }

    const prepared = await publicationFormService.prepareCorrigendumForm({
        previousPublicationFormId: previousPublication.publicationFormId,
        corrigendum: { changedNoticeVersionIdentifier },
    });

    if (!prepared.isSuccess) {
        return prepared;
    }

    return success({
        form: prepared.value,
        correctsPublicationId: previousPublication.id,
    });
}

// The first corrigendum of a migrated above-threshold procedure has no answers
// to carry forward, so it starts from empty answers.
function prepareFromLegacyNotice(
    procedure: Procedure,
): Result<PreparedProcedureCorrigendum> {
    const correction = resolveLegacyNoticeCorrection(procedure);

    if (!correction.isSuccess) {
        return correction;
    }

    return success({
        form: publicationFormService.prepareCorrigendumFormWithoutPredecessor({
            formKey: correction.value.formKey,
            corrigendum: {
                changedNoticeVersionIdentifier:
                    correction.value.legacyNoticeReference,
            },
        }),
        correctsPublicationId: null,
    });
}

async function toCorrigendumResult(
    procedurePublicationId: string,
    publicationFormId: string,
): Promise<Result<CreateProcedureCorrigendumResult>> {
    return success({
        procedurePublicationId,
        publicationFormId,
        firstSectionId:
            await publicationFormService.getFirstSectionId(publicationFormId),
    });
}

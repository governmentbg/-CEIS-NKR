import "server-only";

import { str } from "@/building-blocks/application/localization";
import { listConcessionNoticeRegimes } from "@/building-blocks/domain/concession-notice-regime";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { getConcedentPublicationProfile } from "@/modules/core/contract";
import { getProcedureForUpdate, type Procedure } from "../../../procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import {
    ProcedurePublication,
    type ProcedurePublicationFormKey,
} from "../../domain/procedure-publication";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";
import { createProcedureBindingResolver } from "../procedure-binding-resolver";
import { toPublicationFormSeed } from "../publication-form-seed";
import { resolveProcedureOpeningNoticeForm } from "../resolve-procedure-opening-notice-form";

export interface CreateProcedurePublicationUseCaseInput {
    readonly procedure: Procedure;
    // The form the officer chose, required exactly where the routing has two
    // forms to choose between and refused everywhere it names one. The choice
    // is the form key on the publication row, and nothing else stores it
    // (docs/adr/0032-zk-light-regime-social-services-notices.md).
    readonly formKey?: ProcedurePublicationFormKey | null;
}

export interface CreateProcedurePublicationResult {
    readonly procedurePublicationId: string;
    readonly publicationFormId: string;
    readonly firstSectionId: string | null;
}

// Mints the notice that opens the procedure, on the form its threshold and
// subject route to. Idempotent: a procedure that already holds its notice gets
// it back whatever the caller posts, since the choice the first create recorded
// is not reopened by a repeated click. Above the threshold the subject is
// refused unanswered rather than routed to the standard regime by default, and
// the key is decided here, at creation, because the subject locks from the
// moment the notice exists and TED forbids changing a notice's type afterwards.
export async function createProcedurePublication(
    input: CreateProcedurePublicationUseCaseInput,
): Promise<Result<CreateProcedurePublicationResult>> {
    const { procedure } = input;
    const chosenFormKey = input.formKey ?? null;

    if (procedure.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.amendmentCannotGoLive,
        });
    }

    const [existingLink, concedentProfile] = await Promise.all([
        procedurePublicationReadOnlyRepository.findByProcedureId(procedure.id),
        getConcedentPublicationProfile(procedure.concedentOrganizationId),
    ]);

    if (existingLink) {
        return toPublicationResult(
            existingLink.id,
            existingLink.publicationFormId,
        );
    }

    const draftResult = ensureInDraftStatus(procedure);
    if (!draftResult.isSuccess) {
        return draftResult;
    }

    const precheckResult = resolveFormKey(procedure, chosenFormKey);
    if (!precheckResult.isSuccess) {
        return precheckResult;
    }

    // The key is decided again on the locked row: a basic-data save runs on the
    // same lock, so the subject the key is read off cannot change between this
    // decision and the commit, and the subject lock that save computes sees the
    // notice this transaction mints.
    return executeInTransaction(async () => {
        const lockedProcedure = await getProcedureForUpdate(procedure.id);
        if (!lockedProcedure) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
        }

        const concurrentLink =
            await procedurePublicationReadOnlyRepository.findByProcedureId(
                procedure.id,
            );
        if (concurrentLink) {
            return toPublicationResult(
                concurrentLink.id,
                concurrentLink.publicationFormId,
            );
        }

        const lockedDraftResult = ensureInDraftStatus(lockedProcedure);
        if (!lockedDraftResult.isSuccess) {
            return lockedDraftResult;
        }

        const formKeyResult = resolveFormKey(lockedProcedure, chosenFormKey);
        if (!formKeyResult.isSuccess) {
            return formKeyResult;
        }
        const formKey = formKeyResult.value;

        const created = await publicationFormService.createForm({
            formKey,
            seed: toPublicationFormSeed(concedentProfile),
        });

        if (!created.isSuccess) {
            return created;
        }

        const linkResult = ProcedurePublication.create({
            procedureId: procedure.id,
            publicationFormId: created.value.formId,
            formKey,
            isRepeat: lockedProcedure.isRepeat,
            isAboveEuropeanThreshold: lockedProcedure.isAboveEuropeanThreshold,
            regimes: listConcessionNoticeRegimes(lockedProcedure),
        });

        if (!linkResult.isSuccess) {
            return linkResult;
        }

        await procedurePublicationRepository.create(linkResult.value);
        await publicationFormService.syncBoundValues(
            created.value.formId,
            createProcedureBindingResolver(lockedProcedure),
        );

        return toPublicationResult(linkResult.value.id, created.value.formId);
    });
}

function ensureInDraftStatus(procedure: Procedure): Result {
    if (procedure.status !== ProcedureStatus.Draft) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.notInDraftStatus,
        });
    }

    return success();
}

// The server-side twin of the regime dialog: a notice cannot be minted for a
// mixed subject without a choice, whatever the client posts, and a choice cannot
// name a form the routing did not offer — including where the routing names one
// form and the client posts another.
function resolveFormKey(
    procedure: Procedure,
    chosenFormKey: ProcedurePublicationFormKey | null,
): Result<ProcedurePublicationFormKey> {
    const availability = resolveProcedureOpeningNoticeForm(procedure);

    if (availability.kind === "subjectRequired") {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.openingNoticeSubjectMissing,
        });
    }

    if (availability.kind === "available") {
        if (chosenFormKey !== null && chosenFormKey !== availability.formKey) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    str.procedures.errors.openingNoticeFormNotApplicable,
            });
        }

        return success(availability.formKey);
    }

    if (chosenFormKey === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.openingNoticeFormChoiceMissing,
        });
    }

    if (!availability.candidateFormKeys.includes(chosenFormKey)) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.openingNoticeFormNotApplicable,
        });
    }

    return success(chosenFormKey);
}

async function toPublicationResult(
    procedurePublicationId: string,
    publicationFormId: string,
): Promise<Result<CreateProcedurePublicationResult>> {
    return success({
        procedurePublicationId,
        publicationFormId,
        firstSectionId:
            await publicationFormService.getFirstSectionId(publicationFormId),
    });
}

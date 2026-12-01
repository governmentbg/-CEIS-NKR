import "server-only";

import { str } from "@/building-blocks/application/localization";
import type { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { getConcedentPublicationProfile } from "@/modules/core/contract";
import type { Concession } from "../../../concession";
// Imported by file path rather than the concession feature's barrel: that feature
// already depends on this one, so routing the row lock through its index would
// make the feature dependency graph cyclic.
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { ConcessionPublication } from "../../domain/concession-publication";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import { preloadConcessionBindingResolver } from "../concession-binding-resolver";
import { toResolveFormKeyInput } from "../concession-publication-form-key-input";
import { toPublicationFormSeed } from "../publication-form-seed";
import { resolveConcessionPublicationForm } from "../resolve-concession-publication-form/resolve-concession-publication-form";

export interface CreateConcessionPublicationUseCaseInput {
    readonly concession: Concession;
    // The regime the award notice is announced under, required exactly where
    // the concession's subject admits both regimes and refused everywhere else.
    // It selects the set, and is recorded as nothing but the form key of the
    // rows it produces (docs/adr/0032-zk-light-regime-social-services-notices.md).
    readonly regime?: ConcessionNoticeRegime | null;
}

export interface CreateConcessionPublicationResult {
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
    readonly firstSectionId: string | null;
}

// Mints the forms that open the concession — every form of the set its routing
// requires, which is one form in every case but a concession under Приложение
// № 4 above the threshold, whose Формуляр and TED notice are minted together so
// the officer can never hold half a set. No status gate: the forms are authored
// while the concession is still editable and the whole publish gate runs at
// publish. Idempotent per form key for serialized calls, so a repeated create
// mints only what is missing and returns the set's first form; two that
// genuinely overlap are separated by the partial unique index, which bounds the
// concession to one award row per form key.
//
// An amendment is refused outright. The partial unique index is scoped per
// concessionId, so it would not stop an amendment minting an award notice of its
// own — and that notice's publication would reach open() and mint a second Lot
// ID. Only this refusal, plus the withheld affordance, closes that.
export async function createConcessionPublication(
    input: CreateConcessionPublicationUseCaseInput,
): Promise<Result<CreateConcessionPublicationResult>> {
    const { concession } = input;
    const regime = input.regime ?? null;

    if (concession.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.errors.amendmentCannotHaveAwardNotice,
        });
    }

    // The award notice is what opens the concession, so only a draft may still
    // mint one: a concession migrated open without it was published only in
    // TED by the previous registry and never gains one
    // (docs/adr/migration/migration-0007-legacy-concessions-migration.md).
    const draftResult = concession.ensureInDraftStatus();
    if (!draftResult.isSuccess) {
        return draftResult;
    }

    const [existingLinks, regimeAvailability, concedentProfile] =
        await Promise.all([
            concessionPublicationReadOnlyRepository.findAllByConcessionId(
                concession.id,
            ),
            // Asked without the regime first, purely to learn whether this
            // concession is the case that has one to answer.
            resolveConcessionPublicationForm(
                concession,
                ConcessionPublicationKind.AwardNotice,
            ),
            getConcedentPublicationProfile(concession.concedentOrganizationId),
        ]);

    const existingAwardLinks = existingLinks.filter(
        (link) => link.kind === ConcessionPublicationKind.AwardNotice,
    );

    // A drafted set is answered as it stands: its regime was chosen when it was
    // minted, and the dialog is not offered again while it exists.
    if (
        regimeAvailability.kind !== "available" &&
        existingAwardLinks[0] !== undefined
    ) {
        return toPublicationResult(
            existingAwardLinks[0].id,
            existingAwardLinks[0].publicationFormId,
        );
    }

    if (regimeAvailability.kind === "unresolved") {
        return failure({
            kind: failureKind.state,
            messageKeyword: regimeAvailability.messageKeyword,
        });
    }

    // The server-side twin of the dialog: a notice cannot be minted for a mixed
    // subject without a regime, whatever the client posts, and a regime cannot
    // be recorded against a concession whose subject admits one alone.
    const requiresRegimeChoice =
        regimeAvailability.kind === "requiresRegimeChoice";

    if (requiresRegimeChoice && regime === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.errors.awardNoticeRegimeChoiceMissing,
        });
    }

    if (!requiresRegimeChoice && regime !== null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.errors.awardNoticeRegimeNotApplicable,
        });
    }

    // Resolved once more with the regime supplied, which is what turns the
    // candidate pair into the one set this concession is announced on.
    const formAvailability = requiresRegimeChoice
        ? await resolveConcessionPublicationForm(
              concession,
              ConcessionPublicationKind.AwardNotice,
              { regime },
          )
        : regimeAvailability;

    // Anything but an advertised form. `requiresGroundChoice` is unreachable
    // here — only the amendment notice's routing depends on a legal ground —
    // but it is refused rather than assumed away, so the narrowing stays total.
    if (formAvailability.kind !== "available") {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.publicationForms.errors.formNotAvailable,
        });
    }

    const { formKeys } = formAvailability;
    const existingByFormKey = new Map(
        existingAwardLinks.map((link) => [link.formKey, link]),
    );
    const missingFormKeys = formKeys.filter(
        (formKey) => !existingByFormKey.has(formKey),
    );
    const [firstFormKey] = formKeys;
    const firstExisting =
        firstFormKey !== undefined
            ? existingByFormKey.get(firstFormKey)
            : undefined;

    if (missingFormKeys.length === 0 && firstExisting) {
        return toPublicationResult(
            firstExisting.id,
            firstExisting.publicationFormId,
        );
    }

    const bindingResolver = await preloadConcessionBindingResolver(concession);

    // The routing is re-run on the locked row by `create` below: a basic-data
    // save runs on the same lock, so the subject the regime is read off cannot
    // change between this decision and the commit.
    return executeInTransaction(async () => {
        const lockedConcession = await concessionRepository.findByIdForUpdate(
            concession.id,
        );
        if (!lockedConcession) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const lockedDraftResult = lockedConcession.ensureInDraftStatus();
        if (!lockedDraftResult.isSuccess) {
            return lockedDraftResult;
        }

        const createdByFormKey = new Map<
            string,
            { readonly id: string; readonly publicationFormId: string }
        >();

        for (const formKey of missingFormKeys) {
            const created = await publicationFormService.createForm({
                formKey,
                seed: toPublicationFormSeed(concedentProfile),
            });

            if (!created.isSuccess) {
                return created;
            }

            // The regime rides into the same insert as the form key it
            // selected, and `create` re-runs the routing off the concession's
            // own case to refuse a row it could not have produced.
            const linkResult = ConcessionPublication.create({
                concessionId: concession.id,
                publicationFormId: created.value.formId,
                formKey,
                ...toResolveFormKeyInput(
                    lockedConcession,
                    ConcessionPublicationKind.AwardNotice,
                    { regime },
                ),
            });

            if (!linkResult.isSuccess) {
                return linkResult;
            }

            await concessionPublicationRepository.create(linkResult.value);
            await publicationFormService.syncBoundValues(
                created.value.formId,
                bindingResolver,
            );
            createdByFormKey.set(formKey, {
                id: linkResult.value.id,
                publicationFormId: created.value.formId,
            });
        }

        const first =
            firstFormKey !== undefined
                ? (createdByFormKey.get(firstFormKey) ??
                  existingByFormKey.get(firstFormKey))
                : undefined;

        if (!first) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.publicationForms.errors.formNotAvailable,
            });
        }

        return toPublicationResult(first.id, first.publicationFormId);
    });
}

async function toPublicationResult(
    concessionPublicationId: string,
    publicationFormId: string,
): Promise<Result<CreateConcessionPublicationResult>> {
    return success({
        concessionPublicationId,
        publicationFormId,
        firstSectionId:
            await publicationFormService.getFirstSectionId(publicationFormId),
    });
}

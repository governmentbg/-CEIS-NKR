import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    ConcessionLaw,
    isLotFormConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import type { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import {
    type ConcessionIdentificationSeedData,
    isInternalOnlyPublicationFormKey,
    type PreparedCorrigendumForm,
    type PublicationFormAnswers,
    publicationFormReadOnlyRepository,
    publicationFormService,
    toTedPublicationNumber,
} from "@/building-blocks/publication-forms-shared";
import { getConcedentPublicationProfile } from "@/modules/core/contract";
import type { Concession } from "../../../concession";
// Imported by file path rather than the concession feature's barrel: that feature
// already depends on this one, so routing the row lock through its index would
// make the feature dependency graph cyclic.
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { ConcessionPublication } from "../../domain/concession-publication";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import {
    concessionPublicationReadOnlyRepository,
    type PublishedConcessionPublicationLink,
} from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import { preloadConcessionBindingResolver } from "../concession-binding-resolver";
import { toResolveFormKeyInput } from "../concession-publication-form-key-input";
import { getPublishedConcessionFormAnswersHistory } from "../get-published-concession-form-answers-history/get-published-concession-form-answers-history";
import {
    toConcedentOrganizationSeedData,
    toModificationJustificationCode,
    toPublicationFormSeed,
} from "../publication-form-seed";
import { resolveChangedNoticeVersionIdentifier } from "../resolve-changed-notice-version-identifier";
import { resolveConcessionPublicationForm } from "../resolve-concession-publication-form/resolve-concession-publication-form";
import { resolvePublicationOwningConcessionId } from "../resolve-concession-publication-links";
import {
    resolveZuchkPreviousPublicationValues,
    toZuchkConcessionIdentificationSeedData,
    zuchkPreviousPublicationFormKeys,
} from "../zuchk-previous-publication-values";

export interface CreateConcessionAmendmentNoticeUseCaseInput {
    readonly concession: Concession;
    // The legal ground of the change, required exactly where the routing has two
    // sets to choose between and refused everywhere else. It both selects the
    // set and is written onto every notice row the set produces, in the same
    // inserts, so a notice can never be on a form its own recorded ground did
    // not select.
    readonly modificationGround?: ConcessionModificationGround | null;
}

export interface CreateConcessionAmendmentNoticeResult {
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
    readonly firstSectionId: string | null;
}

// The notices published through TED, whose answers share the eForms node ids.
// The TED contract-modification notice restates the concession as the latest
// of them described it — the previous modification notice, or the award notice
// of either regime when none has followed it — so its author starts from those
// answers rather than from a blank legal basis, buyer service provider or
// procedure identifier. Subtypes 32 and 35 share every node subtype 40 reuses,
// so the carried answers need no mapping
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
const tedNoticeFormKeys: readonly string[] = [
    ConcessionPublicationFormKey.TedAwardNotice,
    ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
    ConcessionPublicationFormKey.TedAmendmentNotice,
];

// What one form of the set is minted from, resolved before the transaction.
interface PreparedAmendmentForm {
    readonly formKey: ConcessionPublicationFormKey;
    readonly previousPublication: PublishedConcessionPublicationLink | null;
    readonly previousNoticeVersionIdentifier: string | null;
    readonly corrigendum: PreparedCorrigendumForm | null;
    readonly previousNoticeAnswers: PublicationFormAnswers | null;
}

// Mints the notices an amendment announces its change set on — every form of
// the set its routing requires — owned by the amendment while they are
// authored, each referencing the concession's most recent published
// publication of its own family, since corrections chain off the prior version.
//
// For ЗК and ЗУЧК a national or TED notice is created fresh rather than seeded
// from that previous publication's answers: an amendment notice is a different
// subtype with different answer keys, so there is nothing to copy. It is seeded
// from the bindings over the amendment's own edited data instead, plus — for ЗК
// above the threshold — the original's procedure facts, which the binding
// resolver reaches through the amendment self-relation, and the version
// identifier of the publication this notice modifies. Under ЗУЧК the
// identification of the concession is seeded from the earlier notices instead,
// since its basic data no longer holds it.
//
// For an internal-only Формуляр (ЗПБ, ЗВ, Приложение № 4) the routed amendment
// key IS the opening Формуляр's own key, so there is everything to copy: the
// notice is a corrigendum of the latest published record of that key, carrying
// its entire answer set forward — earlier corrections included — with the
// concedent block and the bound values re-synced on top
// (docs/adr/0014-zpb-zv-concession-lot-forms.md,
// docs/adr/0023-zk-annex4-exception-concessions.md).
//
// Idempotent per form key: a repeated create mints only what is missing and
// returns the set's first notice. Concurrent creates are serialized on the
// amendment's row lock and re-check inside the transaction, because nothing in
// the schema bounds the notice count — an original accumulates one per applied
// amendment — and a duplicate would make the amendment's notice ambiguous and
// leave apply-back with a notice it cannot move.
export async function createConcessionAmendmentNotice(
    input: CreateConcessionAmendmentNoticeUseCaseInput,
): Promise<Result<CreateConcessionAmendmentNoticeResult>> {
    const { concession } = input;

    if (!concession.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.notAnAmendment,
        });
    }

    const modificationGround = input.modificationGround ?? null;

    const owningConcessionId = resolvePublicationOwningConcessionId(concession);

    const [existingNotices, groundAvailability, profile] = await Promise.all([
        findAmendmentNotices(concession.id),
        // Asked without the ground first, purely to learn whether this
        // amendment is the case that has one to answer.
        resolveConcessionPublicationForm(
            concession,
            ConcessionPublicationKind.AmendmentNotice,
        ),
        getConcedentPublicationProfile(concession.concedentOrganizationId),
    ]);

    if (groundAvailability.kind === "unresolved") {
        return failure({
            kind: failureKind.state,
            messageKeyword: groundAvailability.messageKeyword,
        });
    }

    // A drafted set is answered as it stands: its ground was chosen when it was
    // minted, and the dialog is not offered again while it exists.
    const [firstExistingNotice] = existingNotices;
    if (firstExistingNotice && groundAvailability.kind !== "available") {
        return toNoticeResult(
            firstExistingNotice.id,
            firstExistingNotice.publicationFormId,
        );
    }

    // The server-side twin of the dialog: a notice cannot be minted for a
    // ЗК-above amendment whose ground is unset, whatever the client posts, and a
    // ground cannot be recorded against an amendment whose routing never asked
    // for one.
    const requiresGroundChoice =
        groundAvailability.kind === "requiresGroundChoice";

    if (requiresGroundChoice && modificationGround === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.errors.amendmentModificationGroundMissing,
        });
    }

    if (!requiresGroundChoice && modificationGround !== null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.errors.amendmentModificationGroundNotApplicable,
        });
    }

    // Resolved once more with the ground supplied, which is what turns the
    // candidate pair into the one set this amendment is announced on. The chosen
    // ground may route to a form no provider advertises yet, and the operator
    // has to be told that rather than left with a set the catalogue cannot
    // compile.
    const formAvailability = requiresGroundChoice
        ? await resolveConcessionPublicationForm(
              concession,
              ConcessionPublicationKind.AmendmentNotice,
              { modificationGround },
          )
        : groundAvailability;

    if (formAvailability.kind !== "available") {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.publicationForms.errors.formNotAvailable,
        });
    }

    const { formKeys } = formAvailability;
    const existingFormKeys = new Set(
        existingNotices.map((notice) => notice.formKey),
    );
    const missingFormKeys = formKeys.filter(
        (formKey) => !existingFormKeys.has(formKey),
    );

    if (missingFormKeys.length === 0 && firstExistingNotice) {
        return toFirstNoticeResult(formKeys, existingNotices);
    }

    const [bindingResolver, preparedFormsResult, concessionIdentification] =
        await Promise.all([
            preloadConcessionBindingResolver(concession),
            prepareAmendmentForms(
                concession,
                owningConcessionId,
                missingFormKeys,
            ),
            loadZuchkConcessionIdentification(concession, missingFormKeys),
        ]);

    if (!preparedFormsResult.isSuccess) {
        return preparedFormsResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType: isLotFormConcessionLaw(concession.law)
            ? applicationLogOperationType.createConcessionLotFormAmendment
            : applicationLogOperationType.createConcessionAmendmentNotice,
    });

    return executeInTransactionForResult(async () => {
        const lockedAmendment = await concessionRepository.findByIdForUpdate(
            concession.id,
        );
        if (!lockedAmendment) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const concurrentNotices = await findAmendmentNotices(concession.id);
        const concurrentFormKeys = new Set(
            concurrentNotices.map((notice) => notice.formKey),
        );
        const minted: AmendmentNoticeRow[] = [...concurrentNotices];

        for (const prepared of preparedFormsResult.value) {
            if (concurrentFormKeys.has(prepared.formKey)) {
                continue;
            }

            const created = prepared.corrigendum
                ? await publicationFormService.createCorrigendumForm(
                      prepared.corrigendum,
                  )
                : await publicationFormService.createForm({
                      formKey: prepared.formKey,
                      seed: {
                          ...toPublicationFormSeed(profile),
                          ...(prepared.previousNoticeVersionIdentifier
                              ? {
                                    previousNoticeVersionIdentifier:
                                        prepared.previousNoticeVersionIdentifier,
                                }
                              : {}),
                          ...(modificationGround !== null
                              ? {
                                    modificationJustificationCode:
                                        toModificationJustificationCode(
                                            modificationGround,
                                        ),
                                }
                              : {}),
                          ...(concessionIdentification &&
                          prepared.formKey ===
                              ConcessionPublicationFormKey.BgConcessionAmendmentNotice
                              ? { concessionIdentification }
                              : {}),
                      },
                      ...(prepared.previousNoticeAnswers
                          ? {
                                previousNoticeAnswers:
                                    prepared.previousNoticeAnswers,
                            }
                          : {}),
                  });

            if (!created.isSuccess) {
                return created;
            }

            // The ground rides into the same insert as the form key it
            // selected, so the register's record of the routing decision is
            // written once per row — and `create` re-runs the routing off the
            // concession's own case to refuse a row it could not have produced.
            const linkResult = ConcessionPublication.create({
                concessionId: concession.id,
                publicationFormId: created.value.formId,
                formKey: prepared.formKey,
                correctsPublicationId: prepared.previousPublication?.id ?? null,
                ...toResolveFormKeyInput(
                    concession,
                    ConcessionPublicationKind.AmendmentNotice,
                    { modificationGround },
                ),
            });

            if (!linkResult.isSuccess) {
                return linkResult;
            }

            await concessionPublicationRepository.create(linkResult.value);

            // A corrigendum carries everything forward from the previous
            // record, so only what may have changed since is refreshed: the
            // concedent block — which the seed path applies at creation but the
            // corrigendum copy does not — and the amendment's edited data
            // through the bindings.
            if (prepared.corrigendum && profile) {
                const concedentSync =
                    await publicationFormService.syncConcedentOrganization(
                        created.value.formId,
                        toConcedentOrganizationSeedData(profile),
                    );

                if (!concedentSync.isSuccess) {
                    return concedentSync;
                }
            }

            await publicationFormService.syncBoundValues(
                created.value.formId,
                bindingResolver,
            );

            // The one durable record of why this amendment was announced where
            // it was. The notice row carries the same ground, but only while it
            // exists: deleting a drafted notice takes the ground with it, and
            // this entry is what still says the choice was made.
            await writeLog({
                concessionId: lockedAmendment.amendmentOfConcessionId,
                amendmentId: lockedAmendment.id,
                concessionPublicationId: linkResult.value.id,
                formKey: prepared.formKey,
                modificationGround,
            });

            minted.push({
                id: linkResult.value.id,
                publicationFormId: created.value.formId,
                formKey: prepared.formKey,
            });
        }

        return toFirstNoticeResult(formKeys, minted);
    });
}

// Under ЗУЧК the basic data no longer identifies the concession, so the notice
// starts from what the original's earlier notices stated and the author
// corrects it there (docs/adr/0037-special-law-concession-basic-data-reduction.md).
async function loadZuchkConcessionIdentification(
    concession: Concession,
    formKeys: readonly ConcessionPublicationFormKey[],
): Promise<ConcessionIdentificationSeedData | null> {
    if (
        concession.law !== ConcessionLaw.Zuchk ||
        concession.amendmentOfConcessionId === null ||
        !formKeys.includes(
            ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
        )
    ) {
        return null;
    }

    const publications = await getPublishedConcessionFormAnswersHistory(
        concession.amendmentOfConcessionId,
        zuchkPreviousPublicationFormKeys,
    );

    return toZuchkConcessionIdentificationSeedData(
        resolveZuchkPreviousPublicationValues(publications),
    );
}

interface AmendmentNoticeRow {
    readonly id: string;
    readonly publicationFormId: string;
    readonly formKey: string;
}

async function findAmendmentNotices(
    concessionId: string,
): Promise<AmendmentNoticeRow[]> {
    const publications =
        await concessionPublicationReadOnlyRepository.findAllByConcessionId(
            concessionId,
        );

    return publications.filter(
        (publication) =>
            publication.kind === ConcessionPublicationKind.AmendmentNotice,
    );
}

// Each form chains off the latest published record of its own family. An
// internal-only Формуляр corrects the latest published record of its own key;
// a TED notice of a concession under Приложение № 4 modifies the latest TED
// notice, because that concession's latest publication overall may be its
// Формуляр. Every other notice keeps following the concession's latest
// published publication of any key, as it always has.
async function prepareAmendmentForms(
    concession: Concession,
    owningConcessionId: string,
    formKeys: readonly ConcessionPublicationFormKey[],
): Promise<Result<PreparedAmendmentForm[]>> {
    const [latestPublication, latestTedPublication] = await Promise.all([
        concessionPublicationReadOnlyRepository.findLatestPublishedPublication(
            owningConcessionId,
        ),
        concessionPublicationReadOnlyRepository.findLatestPublishedPublication(
            owningConcessionId,
            tedNoticeFormKeys,
        ),
    ]);

    const prepared: PreparedAmendmentForm[] = [];

    for (const formKey of formKeys) {
        const isOpeningFormCorrigendum =
            isInternalOnlyPublicationFormKey(formKey);
        const isTedNotice = tedNoticeFormKeys.includes(formKey);

        const latestModifiablePublication =
            isTedNotice && concession.isAnnex4Exception
                ? latestTedPublication
                : latestPublication;

        const previousPublication = isOpeningFormCorrigendum
            ? await concessionPublicationReadOnlyRepository.findLatestPublishedPublication(
                  owningConcessionId,
                  [formKey],
              )
            : latestModifiablePublication;

        if (isOpeningFormCorrigendum) {
            if (!previousPublication) {
                return failure({
                    kind: failureKind.state,
                    messageKeyword:
                        str.concessions.errors
                            .corrigendumRequiresPublishedNotice,
                });
            }

            if (!publicationFormService.supportsCorrigendum(formKey)) {
                return failure({
                    kind: failureKind.state,
                    messageKeyword:
                        str.concessions.errors.corrigendumNotSupportedForNotice,
                });
            }
        }

        const restatesLatestTedNotice =
            formKey === ConcessionPublicationFormKey.TedAmendmentNotice &&
            latestTedPublication !== null;

        const [previousNoticeVersionIdentifier, latestTedNotice] =
            await Promise.all([
                previousPublication
                    ? resolveChangedNoticeVersionIdentifier(previousPublication)
                    : resolveLegacyNoticeReference(concession, isTedNotice),
                restatesLatestTedNotice
                    ? publicationFormReadOnlyRepository.findById(
                          latestTedPublication.publicationFormId,
                      )
                    : null,
            ]);

        let corrigendum: PreparedCorrigendumForm | null = null;

        if (isOpeningFormCorrigendum && previousPublication) {
            const changedNoticeVersionIdentifier =
                previousNoticeVersionIdentifier ??
                (await publicationFormService.getMigratedFormReference(
                    previousPublication.publicationFormId,
                ));

            if (!changedNoticeVersionIdentifier) {
                return failure({
                    kind: failureKind.state,
                    messageKeyword:
                        str.concessions.errors
                            .corrigendumRequiresNoticeIdentity,
                });
            }

            const preparedCorrigendum =
                await publicationFormService.prepareCorrigendumForm({
                    previousPublicationFormId:
                        previousPublication.publicationFormId,
                    corrigendum: { changedNoticeVersionIdentifier },
                });

            if (!preparedCorrigendum.isSuccess) {
                return preparedCorrigendum;
            }

            corrigendum = preparedCorrigendum.value;
        }

        prepared.push({
            formKey,
            previousPublication,
            previousNoticeVersionIdentifier,
            corrigendum,
            previousNoticeAnswers: latestTedNotice?.answers ?? null,
        });
    }

    return success(prepared);
}

// An above-threshold migrated concession has no published form here: its
// legacy TED notice stayed in the previous registry, so its first change notice
// refers to that notice by its OJ S number. Every later one chains to its
// predecessor.
function resolveLegacyNoticeReference(
    concession: Concession,
    isTedNotice: boolean,
): string | null {
    return isTedNotice
        ? toTedPublicationNumber(concession.legacyOjsNumber)
        : null;
}

function toFirstNoticeResult(
    formKeys: readonly ConcessionPublicationFormKey[],
    notices: readonly AmendmentNoticeRow[],
): Promise<Result<CreateConcessionAmendmentNoticeResult>> {
    const first =
        formKeys
            .map((formKey) =>
                notices.find((notice) => notice.formKey === formKey),
            )
            .find((notice) => notice !== undefined) ?? notices[0];

    if (!first) {
        return Promise.resolve(
            failure({
                kind: failureKind.state,
                messageKeyword: str.publicationForms.errors.formNotAvailable,
            }),
        );
    }

    return toNoticeResult(first.id, first.publicationFormId);
}

async function toNoticeResult(
    concessionPublicationId: string,
    publicationFormId: string,
): Promise<Result<CreateConcessionAmendmentNoticeResult>> {
    return success({
        concessionPublicationId,
        publicationFormId,
        firstSectionId:
            await publicationFormService.getFirstSectionId(publicationFormId),
    });
}

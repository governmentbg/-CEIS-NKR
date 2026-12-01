import "server-only";

import type { Keyword } from "@/building-blocks/application/localization";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    publicationFormReadOnlyRepository,
} from "@/building-blocks/publication-forms-shared";
import type { Concession } from "../../../concession/domain/concession";
import { ConcessionPublication } from "../../domain/concession-publication";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { toResolveFormKeyInput } from "../concession-publication-form-key-input";
import { concessionPublicationFormTitleKeyword } from "../concession-publication-form-title-keyword";

export interface ConcessionPublicationSubmitStateForm {
    readonly concessionPublicationId: string;
    readonly formKey: string;
    readonly formTitleKeyword: Keyword;
    readonly readyToSubmit: Result;
}

export interface ConcessionPublicationSubmitState {
    // Every required form holds the ReadyToSubmit checkpoint.
    readonly readyToSubmit: Result;
    // One entry per form of the required set, in routing order.
    readonly forms: readonly ConcessionPublicationSubmitStateForm[];
}

// The regime a minted award set was announced under, read off the form key
// of the TED notice in it: the set's keys are the only record of the choice
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
function resolveRecordedRegime(
    rows: readonly { readonly formKey: string }[],
): ConcessionNoticeRegime | null {
    const formKeys = new Set(rows.map((row) => row.formKey));

    if (formKeys.has(ConcessionPublicationFormKey.TedLightRegimeAwardNotice)) {
        return ConcessionNoticeRegime.Light;
    }

    if (formKeys.has(ConcessionPublicationFormKey.TedAwardNotice)) {
        return ConcessionNoticeRegime.Standard;
    }

    return null;
}

// The ready-to-submit check gates publishing, so it reads each publication form
// itself rather than the link's mirrored status: the mirror is updated by a
// queued domain event and trails the form, which would refuse a publish the
// author just validated.
//
// Measured against the set of forms the concession's routing requires rather
// than against the first link row: a concession under Приложение № 4 above the
// threshold publishes its Формуляр and its TED notice together, and neither may
// go without the other (docs/adr/0023-zk-annex4-exception-concessions.md). A set
// not yet minted in full is reported as not found, which is what every caller
// has always read as "the notice does not exist yet". A form that has already
// published counts as ready, which the submit choreography never produces on a
// draft but costs nothing to tolerate.
export async function getConcessionPublicationSubmitState(
    concession: Concession,
): Promise<Result<ConcessionPublicationSubmitState>> {
    const kind = concession.isAmendment
        ? ConcessionPublicationKind.AmendmentNotice
        : ConcessionPublicationKind.AwardNotice;
    const ownRows = (
        await concessionPublicationReadOnlyRepository.findAllByConcessionId(
            concession.id,
        )
    ).filter((row) => row.kind === kind);

    const formKeysResult =
        ConcessionPublication.resolveConcessionPublicationFormKeys(
            toResolveFormKeyInput(concession, kind, {
                modificationGround: ownRows[0]?.modificationGround ?? null,
                regime: resolveRecordedRegime(ownRows),
            }),
        );
    const formKeys = formKeysResult.isSuccess ? formKeysResult.value : [];
    const rows = formKeys.flatMap((formKey) => {
        const row = ownRows.find((candidate) => candidate.formKey === formKey);

        return row ? [row] : [];
    });

    if (rows.length === 0 || rows.length !== formKeys.length) {
        return notFound();
    }

    const forms = await Promise.all(
        rows.map(async (row) => {
            const publicationForm =
                await publicationFormReadOnlyRepository.findById(
                    row.publicationFormId,
                );

            return publicationForm
                ? {
                      concessionPublicationId: row.id,
                      formKey: row.formKey,
                      formTitleKeyword: concessionPublicationFormTitleKeyword(
                          row.formKey,
                          row.kind,
                      ),
                      readyToSubmit: isReadyToSubmit(publicationForm.status),
                  }
                : null;
        }),
    );

    const presentForms = forms.filter((form) => form !== null);
    if (presentForms.length !== forms.length) {
        return notFound();
    }

    return success({
        readyToSubmit: presentForms.every(
            (form) => form.readyToSubmit.isSuccess,
        )
            ? success()
            : notReadyToSubmit(),
        forms: presentForms,
    });
}

function isReadyToSubmit(status: PublicationFormStatus): Result {
    return status === PublicationFormStatus.ReadyToSubmit ||
        status === PublicationFormStatus.Published
        ? success()
        : notReadyToSubmit();
}

function notReadyToSubmit(): Result {
    return failure({
        kind: failureKind.state,
        messageKeyword:
            keywords.concessions.errors.publicationFormNotReadyToSubmit,
    });
}

function notFound<TValue>(): Result<TValue> {
    return failure({
        kind: failureKind.notFound,
        messageKeyword: keywords.publicationForms.errors.notFound,
        resource: "publicationForm",
    });
}

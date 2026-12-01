import "server-only";

import { str } from "@/building-blocks/application/localization";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    publicationFormService,
    toTedPublicationNumber,
} from "@/building-blocks/publication-forms-shared";
import type { Procedure } from "../../../procedure";
import { ProcedurePublication } from "../../domain/procedure-publication";

export interface LegacyNoticeCorrection {
    readonly formKey: string;
    readonly legacyNoticeReference: string;
}

// An above-threshold migrated procedure has no published form here: its legacy
// TED notice stayed in the previous registry, so its first corrigendum refers to
// that notice by its OJ S number. That notice was a standard-regime concession
// notice in every migrated case — the legacy registry published no light-regime
// notice — so the corrigendum keeps the notice type on subtype 19
// (docs/adr/0032-zk-light-regime-social-services-notices.md, "Legacy data").
export function resolveLegacyNoticeCorrection(
    procedure: Pick<
        Procedure,
        "isAboveEuropeanThreshold" | "isRepeat" | "legacyOjsNumber"
    >,
): Result<LegacyNoticeCorrection> {
    const legacyNoticeReference = toTedPublicationNumber(
        procedure.legacyOjsNumber,
    );

    if (!procedure.isAboveEuropeanThreshold || legacyNoticeReference === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.corrigendumRequiresPublishedNotice,
        });
    }

    const [formKey] = ProcedurePublication.resolveConcessionPublicationFormKeys(
        procedure,
        [ConcessionNoticeRegime.Standard],
    );

    if (
        formKey === undefined ||
        !publicationFormService.supportsCorrigendum(formKey)
    ) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.corrigendumNotSupportedForNotice,
        });
    }

    return success({ formKey, legacyNoticeReference });
}

import {
    ConcessionLaw,
    isSpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import type { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
import {
    type ConcessionNoticeRegime,
    listConcessionNoticeRegimes,
} from "@/building-blocks/domain/concession-notice-regime";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import type { Concession } from "../../concession/domain/concession";
import {
    isZkConcessionOrigin,
    type ResolveConcessionPublicationFormKeyInput,
} from "../domain/concession-publication";
import type { ConcessionPublicationKind } from "../domain/concession-publication-kind";

export interface ResolveFormKeyChoices {
    // The legal ground of the change, the operator's answer to the one question
    // an amendment's routing cannot observe.
    readonly modificationGround?: ConcessionModificationGround | null;
    // The regime the award notice is announced under, the operator's answer
    // where the concession's subject admits both.
    readonly regime?: ConcessionNoticeRegime | null;
}

// Narrows a concession onto the routing union. A special law carries no
// threshold and admits no modification ground; ЗК carries its origin and the
// threshold, and the threshold's null case is passed through rather than
// answered here so the domain stays the only place that decides what a missing
// routing input means. The origin is handed over as persisted, a migrated
// LEGACY_PROCEDURE included, so the routing table is the one place that says
// which origins share a case.
//
// The regimes are read off the concession's own subject, by the same rule the
// procedure applied to its copy of it: a procedure-born concession cannot
// change the subject it was handed, so an only-social subject lands on the
// light-regime award notice its opening notice matched, and a migrated
// concession, which holds no services sub-types, routes to the standard one
// with no special case (docs/adr/0032-zk-light-regime-social-services-notices.md).
//
// The kind and the choices are the caller's, not the concession's. The kind says
// which notice family is being routed; the ground and the regime are the
// operator's answers to the questions the register cannot observe. The ground
// is stored on the publication row this routing produces — which, when it is an
// amendment, apply-back deletes — and the regime only as that row's form key.
export function toResolveFormKeyInput(
    concession: Concession,
    kind: ConcessionPublicationKind,
    choices: ResolveFormKeyChoices = {},
): ResolveConcessionPublicationFormKeyInput {
    const { law, origin, isAboveEuropeanThreshold } = concession;

    if (isSpecialConcessionLaw(law)) {
        return { kind, law };
    }

    return {
        kind,
        law: ConcessionLaw.Zk,
        // A stored ЗК row never carries the special-law origin
        // (concession_law_origin_check), so the fallback is unreachable and
        // only satisfies the type.
        origin: isZkConcessionOrigin(origin)
            ? origin
            : ConcessionOrigin.Procedure,
        isAboveEuropeanThreshold,
        regimes: listConcessionNoticeRegimes(concession),
        regime: choices.regime ?? null,
        modificationGround: choices.modificationGround ?? null,
    };
}

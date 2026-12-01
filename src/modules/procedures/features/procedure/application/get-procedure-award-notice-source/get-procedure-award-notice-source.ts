import "server-only";

import type { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { eformsTedFormKeyPrefix } from "@/building-blocks/publication-forms-shared";
// Imported by file path rather than the owning feature's barrel: it already
// depends on the procedure feature, so routing this back-edge through its index
// would make the feature dependency graph cyclic.
import { resolveOpeningNoticeRegime } from "../../../procedure-publication/domain/procedure-publication";
import { ProcedurePublicationKind } from "../../../procedure-publication/domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../../../procedure-publication/infrastructure/procedure-publication-read-only-repository";
import type { AwardCriterion } from "../../domain/procedure";
import type { ProcedureType } from "../../domain/procedure-type";
import { procedureRepository } from "../../infrastructure/procedure-repository";

export interface ProcedureAwardNoticeCriterion {
    readonly criterionName: string;
    readonly relativeWeight: number;
}

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

// The facts a concession's award notice needs from the procedure that produced
// it, and **only** those the concession has no column for. ADR 0007 fixed
// procedure -> concession as a one-time snapshot with no re-sync while this
// service reads live, so an overlapping field would give one notice field two
// possible sources: a correction to a completed procedure would reach the notice
// while the register entry it announces still said the old thing. Because this
// shape excludes the overlap, every notice field has exactly one source and the
// two cannot disagree. Adding a field the concession already holds is the error
// this rule forbids.
//
// It shrank by exactly what moved onto the concession — the CPV classification,
// the announced value and the award decision — which is how that move honoured
// this rule where duplicating them would not. The notices that read them now
// resolve them from concession columns under their historical `procedure.*`
// source ids (docs/adr/0013-concession-amendment-publication-forms.md).
//
// `previousNoticePublicationNumber` is the number TED assigned the procedure's
// own concession notice, not the registry Lot ID the concession snapshotted as
// `procedurePublicationNumber` — the two are different identifiers of different
// things, so this is a complement rather than an overlap.
//
// `openingNoticeRegime` is the regime that notice was published under, read off
// its form key: the light regime for a prior information notice, the standard
// one for a concession notice, and null for a national notice. It preselects
// the award notice's own regime where the concession's subject leaves the
// officer a choice, so the consistent chain is the default without making a
// deliberate correction impossible
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
export interface ProcedureAwardNoticeSource {
    readonly procedureType: ProcedureType | null;
    readonly awardCriteria: readonly ProcedureAwardNoticeCriterion[];
    readonly previousNoticeIdentifier: string | null;
    readonly previousNoticePublicationNumber: string | null;
    readonly openingNoticeRegime: ConcessionNoticeRegime | null;
}

// The procedure-side facts behind a concession award notice, or null when there
// is no such procedure. Reachable only for a ЗК concession, which by the
// `ЗК ⟺ procedure` invariant always has one.
//
// The previous notice is the procedure's own concession notice — the notice this
// award notice follows — read from the publication link where its identity was
// stamped when it reached Published. Nothing is re-parsed from the notice XML. A
// corrigendum is deliberately not the answer: what the award notice cites is the
// notice that opened the procedure, whichever corrections it later carried. Only
// an Official Journal notice is cited: a repeat procedure opens on a notice in
// Държавен вестник above the threshold too, and the award of a procedure called
// nationally has no Official Journal call for TED to refer to
// (docs/adr/0033-repeat-procedure-notice.md).
//
// The award decision is the решение за определяне на концесионер. A procedure
// carries at most one — the row is unique per procedure, and a decision awarding
// to the second-ranked participant rewrites its number and date — so the decision
// found here is by construction the last one, which is the only one the
// specification generates the notice from.
//
// Authorizes on its own because the procedures contract exposes it to arbitrary
// callers outside this module, which is a context nothing has authorized by the
// time it runs. The procedure is read first only to resolve the organization the
// permission is checked against; nothing else is loaded until it passes.
export async function getProcedureAwardNoticeSource(
    procedureId: string,
): Promise<ProcedureAwardNoticeSource | null> {
    const procedure = await procedureRepository.findById(procedureId);

    if (!procedure) {
        return null;
    }

    await authorizationService.requirePermissions({
        organizationId: procedure.concedentOrganizationId,
        permissions: requiredPermission,
    });

    const publishedPublications =
        await procedurePublicationReadOnlyRepository.findPublishedByProcedureId(
            procedureId,
        );

    const concessionNotice = publishedPublications.find(
        (publication) =>
            publication.kind === ProcedurePublicationKind.ConcessionNotice,
    );
    const tedConcessionNotice = concessionNotice?.formKey.startsWith(
        eformsTedFormKeyPrefix,
    )
        ? concessionNotice
        : null;

    return {
        procedureType: procedure.procedureType,
        awardCriteria: (procedure.awardCriteria ?? []).map(toCriterion),
        previousNoticeIdentifier: tedConcessionNotice?.noticeIdentifier ?? null,
        previousNoticePublicationNumber:
            tedConcessionNotice?.publicationNumber ?? null,
        openingNoticeRegime: concessionNotice
            ? resolveOpeningNoticeRegime(concessionNotice.formKey)
            : null,
    };
}

function toCriterion(criterion: AwardCriterion): ProcedureAwardNoticeCriterion {
    return {
        criterionName: criterion.criterionName,
        relativeWeight: criterion.relativeWeight,
    };
}

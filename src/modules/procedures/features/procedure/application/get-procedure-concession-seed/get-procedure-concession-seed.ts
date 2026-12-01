import "server-only";

import { toCalendarDate } from "@/building-blocks/domain/calendar-date";
import {
    copyJointConcedents,
    type JointConcedent,
} from "@/building-blocks/domain/joint-concedent";

// Imported by file path rather than the concessionaire-selection-decision
// barrel: that feature already depends on the procedure feature, so routing this
// back-edge through its index would make the feature dependency graph cyclic.
import { getEffectiveConcessionaireSelectionDecision } from "../../../concessionaire-selection-decision/application/get-effective-concessionaire-selection-decision/get-effective-concessionaire-selection-decision";
import type { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import type { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import {
    findOpeningNoticeServices,
    type ProcedureConcessionSeedService,
} from "./find-opening-notice-services";

export interface ProcedureConcessionSeedGroupMember {
    readonly name: string;
    readonly registrationData: string;
}

// The procedure's object location, handed over as the concession's first — and,
// at creation, only — place of performance. The concession models several,
// ordered, with the first as the primary site.
export interface ProcedureConcessionSeedPlaceOfPerformance {
    readonly settlement: string;
    readonly municipality: string;
    readonly nutsCode: string;
}

// Everything a completed procedure hands to the concession it produces. The
// concession copies these once at creation and never joins back, so the seed
// carries the procedure's own Lot ID and its joint pairing alongside the basic
// data: a joint procedure whose pairing was dropped would yield a concession
// classified under a single grantor and an award notice unable to name the
// other authorities.
export interface ProcedureConcessionSeed {
    readonly concedentOrganizationId: string;
    readonly procedureId: string;
    readonly procedurePublicationNumber: string | null;
    readonly concessionName: string;
    readonly concedentName: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly concessionSubjectType: ConcessionSubjectType;
    readonly constructionSubTypes: string[];
    readonly servicesSubTypes: string[];
    readonly subjectShortDescription: string | null;
    readonly objectShortDescription: string | null;
    readonly concessionTerritory: string | null;
    readonly placesOfPerformance: ProcedureConcessionSeedPlaceOfPerformance[];
    readonly businessActivities: readonly string[];
    readonly geoLat: number | null;
    readonly geoLng: number | null;
    // The CPV classification, the announced value and the award decision moved
    // onto the concession, so they are handed over here rather than read live
    // off the procedure by the award notice
    // (docs/adr/0013-concession-amendment-publication-forms.md).
    readonly mainCpvCode: string | null;
    readonly additionalCpvCodes: string[];
    readonly estimatedValueEur: number | null;
    readonly services: ProcedureConcessionSeedService[];
    readonly awardDecisionNumber: string | null;
    readonly awardDecisionDate: Date | null;
    readonly awardedParticipantRank: ConcessionaireSelectionDecisionKind;
    readonly euFundedProject: boolean | null;
    readonly euProjectInformation: string | null;
    readonly concessionaireName: string;
    readonly concessionaireRegistrationData: string;
    readonly concessionaireNationality: string;
    readonly concessionaireIsGroup: boolean;
    readonly concessionaireGroupMembers: ProcedureConcessionSeedGroupMember[];
    readonly concessionaireGroupRepresentative: string | null;
    readonly contractValueEur: number | null;
    readonly contractDurationMonths: number | null;
    readonly jointConcedents: readonly JointConcedent[];
    // The operator whose completion produced this seed, read off the
    // procedure's last audit writer — completion is the procedure's final
    // transition, so nothing overwrites it. The consumer attributes the
    // concession's creation log entry to this user, since the mint itself runs
    // in the worker where no session exists.
    readonly completedByUserId: string | null;
}

// The prefill a completed procedure offers, or null when there is nothing to
// seed from: no such procedure, no subject classified, or no concessionaire
// awarded. The concessionaire and the concession value are read from the
// effective concessionaire-selection decision the completion required to be
// signed — the second-place one where the procedure signed one, so both belong
// to the participant that decision determined.
//
// The announced maximum duration prefills the contract term rather than fixing
// it — an offer is permitted to undercut the ceiling, so the author may lower it
// on the concession.
export async function getProcedureConcessionSeed(
    procedureId: string,
): Promise<ProcedureConcessionSeed | null> {
    // The Lot ID lives on the registry file the procedure is entered in, which
    // the basic-data read model flattens; the entity carries only the file's id.
    const [procedure, basicData, concessionaireSelectionDecision, services] =
        await Promise.all([
            procedureRepository.findById(procedureId),
            procedureReadOnlyRepository.findBasicDataById(procedureId),
            getEffectiveConcessionaireSelectionDecision(procedureId),
            findOpeningNoticeServices(procedureId),
        ]);

    const awardedParticipant =
        concessionaireSelectionDecision?.awardedParticipant;

    if (procedure?.concessionSubjectType == null || !awardedParticipant) {
        return null;
    }

    return {
        concedentOrganizationId: procedure.concedentOrganizationId,
        procedureId: procedure.id,
        procedurePublicationNumber: basicData?.publicationNumber ?? null,
        concessionName: procedure.concessionName,
        concedentName: procedure.concedentName,
        isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
        concessionSubjectType: procedure.concessionSubjectType,
        constructionSubTypes: [...procedure.constructionSubTypes],
        servicesSubTypes: [...procedure.servicesSubTypes],
        subjectShortDescription: procedure.subjectShortDescription,
        objectShortDescription: procedure.objectShortDescription,
        concessionTerritory: procedure.concessionTerritory,
        placesOfPerformance: toPlacesOfPerformance(procedure),
        businessActivities: procedure.businessActivities.map(
            (activity) => activity.description,
        ),
        geoLat: procedure.geoLat,
        geoLng: procedure.geoLng,
        mainCpvCode: procedure.cpvMain,
        additionalCpvCodes: [...procedure.cpvAdditional],
        estimatedValueEur: procedure.estimatedValueEur,
        services,
        awardDecisionNumber:
            concessionaireSelectionDecision.decisionNumber ?? null,
        // The decision date is held as an instant, while the concession keeps
        // the calendar day it falls on.
        awardDecisionDate: concessionaireSelectionDecision.decisionDate
            ? toCalendarDate(concessionaireSelectionDecision.decisionDate)
            : null,
        awardedParticipantRank: concessionaireSelectionDecision.kind,
        euFundedProject: procedure.euFunded,
        euProjectInformation: procedure.euProjectInfo,
        concessionaireName: awardedParticipant.name,
        concessionaireRegistrationData: awardedParticipant.registrationData,
        concessionaireNationality: awardedParticipant.nationality,
        concessionaireIsGroup: awardedParticipant.isGroup,
        concessionaireGroupMembers: awardedParticipant.groupMembers.map(
            (member) => ({
                name: member.name,
                registrationData: member.registrationData,
            }),
        ),
        concessionaireGroupRepresentative:
            awardedParticipant.groupRepresentative,
        contractValueEur: concessionaireSelectionDecision.concessionValue,
        contractDurationMonths: procedure.maxDurationMonths,
        jointConcedents: copyJointConcedents(procedure.jointConcedents),
        completedByUserId: procedure.updatedByUserId ?? null,
    };
}

// A place of performance states its settlement, municipality and NUTS code
// together, so a procedure that classified only some of them hands over no place
// at all rather than a half-stated one the concession's notices would print with
// a blank column.
function toPlacesOfPerformance(procedure: {
    readonly objectSettlement: string | null;
    readonly objectMunicipality: string | null;
    readonly objectNutsCode: string | null;
}): ProcedureConcessionSeedPlaceOfPerformance[] {
    const { objectSettlement, objectMunicipality, objectNutsCode } = procedure;

    if (
        objectSettlement === null ||
        objectMunicipality === null ||
        objectNutsCode === null
    ) {
        return [];
    }

    return [
        {
            settlement: objectSettlement,
            municipality: objectMunicipality,
            nutsCode: objectNutsCode,
        },
    ];
}

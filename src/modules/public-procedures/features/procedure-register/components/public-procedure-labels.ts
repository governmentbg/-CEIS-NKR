import { type Keyword, str } from "@/building-blocks/application/localization";
import {
    ConcessionKind,
    PublicConcessionSubjectType as ConcessionSubjectType,
    PublicProcedureBatchStatus as ProcedureBatchStatus,
    PublicProcedureStatus as ProcedureStatus,
    PublicProcedureType as ProcedureType,
} from "../domain/public-procedure-register-query";

// Enum label maps for the register's server components (the cards and the
// applied-filter summary). The search dialog keeps its own copy built from the
// client barrel: the two localization barrels are not interchangeable — this
// one reaches `next/headers`, so it cannot be pulled into a client component,
// and the client one's `str` is undefined on the server, which silently renders
// every label empty rather than failing.

export const procedureTypeKeywords: Record<ProcedureType, Keyword> = {
    [ProcedureType.Open]: str.procedures.basicData.procedureTypes.open,
    [ProcedureType.CompetitiveNegotiation]:
        str.procedures.basicData.procedureTypes.competitiveNegotiation,
    [ProcedureType.CompetitiveDialogue]:
        str.procedures.basicData.procedureTypes.competitiveDialogue,
    [ProcedureType.SocialSpecific]:
        str.procedures.basicData.procedureTypes.socialSpecific,
};

export const concessionSubjectKeywords: Record<ConcessionSubjectType, Keyword> =
    {
        [ConcessionSubjectType.Construction]:
            str.procedures.basicData.subjectSection.construction,
        [ConcessionSubjectType.Services]:
            str.procedures.basicData.subjectSection.services,
        [ConcessionSubjectType.LegacyUseZk2018]:
            str.common.migratedRecord.legacySubjectTypes.useZk2018,
        [ConcessionSubjectType.LegacyConstructionZk2006]:
            str.common.migratedRecord.legacySubjectTypes.constructionZk2006,
        [ConcessionSubjectType.LegacyServicesZk2006]:
            str.common.migratedRecord.legacySubjectTypes.servicesZk2006,
        [ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]:
            str.common.migratedRecord.legacySubjectTypes
                .specialUseStatePropertyZk1995,
        [ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]:
            str.common.migratedRecord.legacySubjectTypes
                .specialUseMunicipalPropertyZos,
    };

export const concessionKindKeywords: Record<ConcessionKind, Keyword> = {
    [ConcessionKind.State]: str.procedures.publicRegister.concessionKinds.state,
    [ConcessionKind.Municipal]:
        str.procedures.publicRegister.concessionKinds.municipal,
    [ConcessionKind.Joint]: str.procedures.publicRegister.concessionKinds.joint,
};

// Only the publicly visible statuses: a procedure that has not published its
// notice never reaches the register, so there is no label for one.
export const publicProcedureStatusKeywords: Record<ProcedureStatus, Keyword> = {
    [ProcedureStatus.Open]: str.procedures.myProcedures.statuses.open,
    [ProcedureStatus.Suspended]: str.procedures.myProcedures.statuses.suspended,
    [ProcedureStatus.Completed]: str.procedures.myProcedures.statuses.completed,
    [ProcedureStatus.Terminated]:
        str.procedures.myProcedures.statuses.terminated,
};

export const publicProcedureBatchStatusKeywords: Record<
    ProcedureBatchStatus,
    Keyword
> = {
    [ProcedureBatchStatus.Open]: str.procedures.batch.statuses.open,
    [ProcedureBatchStatus.Closed]: str.procedures.batch.statuses.closed,
};

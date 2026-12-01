import { type Keyword, str } from "@/building-blocks/application/localization";
import {
    ConcessionKind,
    PublicConcessionStatus as ConcessionStatus,
    PublicConcessionSubjectType as ConcessionSubjectType,
} from "../domain/public-concession-register-query";

// Enum label maps for the register's server components (the cards and the
// applied-filter summary). The search dialog keeps its own copy built from the
// client barrel: the two localization barrels are not interchangeable — this
// one reaches `next/headers`, so it cannot be pulled into a client component,
// and the client one's `str` is undefined on the server, which silently renders
// every label empty rather than failing.

export const concessionSubjectKeywords: Record<ConcessionSubjectType, Keyword> =
    {
        [ConcessionSubjectType.Construction]:
            str.concessions.subjectType.construction,
        [ConcessionSubjectType.Services]: str.concessions.subjectType.services,
        [ConcessionSubjectType.Use]: str.concessions.subjectType.use,
        [ConcessionSubjectType.MineralWater]:
            str.concessions.subjectType.mineralWater,
        [ConcessionSubjectType.SeaBeach]: str.concessions.subjectType.seaBeach,
        [ConcessionSubjectType.UndergroundResources]:
            str.concessions.subjectType.undergroundResources,
        [ConcessionSubjectType.NaturalResources]:
            str.concessions.subjectType.naturalResources,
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
    [ConcessionKind.State]:
        str.concessions.publicRegister.concessionKinds.state,
    [ConcessionKind.Municipal]:
        str.concessions.publicRegister.concessionKinds.municipal,
    [ConcessionKind.Joint]:
        str.concessions.publicRegister.concessionKinds.joint,
};

// Only the publicly visible statuses: a concession that has not published its
// award notice never reaches the register, so there is no label for one.
export const publicConcessionStatusKeywords: Record<ConcessionStatus, Keyword> =
    {
        [ConcessionStatus.Open]: str.concessions.status.open,
        [ConcessionStatus.Terminated]: str.concessions.status.terminated,
    };

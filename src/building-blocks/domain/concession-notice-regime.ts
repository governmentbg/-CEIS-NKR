// The regime a ЗК concession above the European threshold is announced under in
// the Official Journal. Directive 2014/23/EU Article 19 subjects concessions
// for the social and other specific services of its Annex IV — ЗК Приложение
// № 3 — to a lighter set of obligations, and eForms gives that regime its own
// notices: subtype 14 opens such a concession and subtype 35 awards it, where
// every other concession above the threshold takes subtypes 19 and 32
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
export const ConcessionNoticeRegime = {
    Standard: "STANDARD",
    Light: "LIGHT",
} as const;

export type ConcessionNoticeRegime =
    (typeof ConcessionNoticeRegime)[keyof typeof ConcessionNoticeRegime];

export const concessionNoticeRegimes = Object.values(
    ConcessionNoticeRegime,
) as readonly ConcessionNoticeRegime[];

export function isValidConcessionNoticeRegime(
    value: string,
): value is ConcessionNoticeRegime {
    return concessionNoticeRegimes.includes(value as ConcessionNoticeRegime);
}

// The procedure and the concession each declare their own subject enums, and
// both spell these two values identically, so the rule compares the string
// values and depends on neither module.
const servicesSubjectType = "SERVICES";
const socialAnnex3ServicesSubType = "social_annex3";

interface ConcessionNoticeRegimeSubject {
    readonly concessionSubjectType: string | null;
    readonly servicesSubTypes: readonly string[];
}

// The regimes a ЗК concession above the European threshold may be announced
// under. One value where the subject decides, both where чл. 8, ал. 3 ЗК turns
// on a comparison of estimated values the register does not hold: a services
// concession made only of Приложение № 3 services is light-regime, one made of
// those and other services is light-regime only when the social services
// outweigh the rest, and the officer is the one who knows. A works concession
// is never light-regime (Directive Art. 20(1)): its `social_annex3` sub-type
// describes ancillary services and stays a descriptive fact.
export function listConcessionNoticeRegimes(
    subject: ConcessionNoticeRegimeSubject,
): readonly ConcessionNoticeRegime[] {
    if (subject.concessionSubjectType !== servicesSubjectType) {
        return [ConcessionNoticeRegime.Standard];
    }

    const servicesSubTypes = new Set(subject.servicesSubTypes);

    if (!servicesSubTypes.has(socialAnnex3ServicesSubType)) {
        return [ConcessionNoticeRegime.Standard];
    }

    return servicesSubTypes.size === 1
        ? [ConcessionNoticeRegime.Light]
        : [ConcessionNoticeRegime.Light, ConcessionNoticeRegime.Standard];
}

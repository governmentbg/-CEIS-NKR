import { ConcedentType } from "./concedent-type";

// The law a concession rests on. It is not a label: it decides which documents
// must be attached, which publication form announces the concession, what its
// subject is and how its registry number is composed, so every concessions
// feature keys on it. See docs/adr/0007-concession-core-model.md.
export const ConcessionLaw = {
    // Закон за концесиите
    Zk: "ZK",
    // Закон за устройството на Черноморското крайбрежие
    Zuchk: "ZUCHK",
    // Закон за подземните богатства
    Zpb: "ZPB",
    // Закон за водите
    Zv: "ZV",
} as const;

export type ConcessionLaw = (typeof ConcessionLaw)[keyof typeof ConcessionLaw];

export function isValidConcessionLaw(value: string): value is ConcessionLaw {
    return Object.values(ConcessionLaw).includes(value as ConcessionLaw);
}

// The laws a concession may be created under directly. A ЗК concession is only
// ever produced by a completed procedure, so it is absent here and the manual
// create factory refuses it.
export const specialConcessionLaws = [
    ConcessionLaw.Zuchk,
    ConcessionLaw.Zpb,
    ConcessionLaw.Zv,
] as const;

export type SpecialConcessionLaw = (typeof specialConcessionLaws)[number];

export function isSpecialConcessionLaw(
    value: string,
): value is SpecialConcessionLaw {
    return specialConcessionLaws.includes(value as SpecialConcessionLaw);
}

// ЗПБ and ЗВ open a concession's register entry with an internal-only Формуляр
// that is never announced, so nothing on their screens may call it an обявление
// (docs/adr/0014-zpb-zv-concession-lot-forms.md).
export function isLotFormConcessionLaw(law: ConcessionLaw): boolean {
    return law === ConcessionLaw.Zpb || law === ConcessionLaw.Zv;
}

const municipalUnavailableSpecialConcessionLaws: ReadonlySet<SpecialConcessionLaw> =
    new Set([ConcessionLaw.Zuchk, ConcessionLaw.Zpb]);

export function isSpecialConcessionLawAvailableToConcedent(
    law: SpecialConcessionLaw,
    concedentType: ConcedentType,
): boolean {
    return (
        concedentType !== ConcedentType.Municipal ||
        !municipalUnavailableSpecialConcessionLaws.has(law)
    );
}

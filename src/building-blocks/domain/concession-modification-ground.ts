// The legal ground a concession amendment rests on. It is not a label: Directive
// 2014/23/EU Article 43(1) lists the grounds on which a concession contract may
// be modified without a new award procedure and orders an Official Journal
// modification notice for two of them — points (b) and (c), transposed as
// **чл. 138** and **чл. 139 ЗК** — so the ground decides which notice announces
// the amendment (docs/adr/0013-concession-amendment-publication-forms.md).
//
// The six values are the six semantics of the eForms `modification-justification`
// codelist, whose codes the TED notice states in BT-200-Contract:
//
//   ADDITIONAL_WORKS_SERVICES    add-wss    чл. 138 ЗК
//   UNFORESEEN_CIRCUMSTANCES     mod-cir    чл. 139 ЗК
//   REVIEW_CLAUSE                mod-rev
//   NON_SUBSTANTIAL              mod-nons
//   DE_MINIMIS                   mod-minv
//   CONCESSIONAIRE_REPLACEMENT   mod-repl
//
// One ground per amendment: a modification resting on several is recorded as the
// one that determines its publication, which under Article 43(1) is whichever
// (b)/(c) ground is present. The string values match the Prisma
// `ConcessionModificationGround` enum.
export const ConcessionModificationGround = {
    // Допълнително строителство, услуги или доставки от първоначалния
    // концесионер.
    AdditionalWorksServices: "ADDITIONAL_WORKS_SERVICES",
    // Обстоятелства, които добросъвестен концедент не би могъл да предвиди.
    UnforeseenCircumstances: "UNFORESEEN_CIRCUMSTANCES",
    // Изменение въз основа на клауза за преразглеждане или опция.
    ReviewClause: "REVIEW_CLAUSE",
    // Изменение, което не е съществено.
    NonSubstantial: "NON_SUBSTANTIAL",
    // Изменение с минимална стойност.
    DeMinimis: "DE_MINIMIS",
    // Нов концесионер заменя стария поради правоприемство.
    ConcessionaireReplacement: "CONCESSIONAIRE_REPLACEMENT",
} as const;

export type ConcessionModificationGround =
    (typeof ConcessionModificationGround)[keyof typeof ConcessionModificationGround];

// The order the grounds are offered in, which is the order Article 43(1) lists
// them: the two that oblige an Official Journal notice first.
export const concessionModificationGrounds = [
    ConcessionModificationGround.AdditionalWorksServices,
    ConcessionModificationGround.UnforeseenCircumstances,
    ConcessionModificationGround.ReviewClause,
    ConcessionModificationGround.NonSubstantial,
    ConcessionModificationGround.DeMinimis,
    ConcessionModificationGround.ConcessionaireReplacement,
] as const;

// The two grounds Article 43(1) makes an Official Journal obligation. Everything
// else is announced nationally.
export const officialJournalModificationGrounds: ReadonlySet<ConcessionModificationGround> =
    new Set([
        ConcessionModificationGround.AdditionalWorksServices,
        ConcessionModificationGround.UnforeseenCircumstances,
    ]);

export function isValidConcessionModificationGround(
    value: string,
): value is ConcessionModificationGround {
    return Object.values(ConcessionModificationGround).includes(
        value as ConcessionModificationGround,
    );
}

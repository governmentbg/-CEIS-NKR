// The forms a concession's notices can be announced on: six for the award
// notice, three for the amendment notice — the ЗПБ and ЗВ open-lot keys serve
// both kinds.
//
// Only the keys live here; the definitions, seeds, bindings, layouts and
// read-only overlays behind them belong to their providers. The TED keys name
// the eForms subtype they serialize to, as `ted:cn-19` does —
// `ted:can-modif-40` is subtype 40, `can-modif` under legal basis 32014L0023,
// the concessions directive's contract-modification notice, and
// `ted:can-social-35` is subtype 35, `can-social`, the directive's light-regime
// award notice for the social and other specific services of Приложение № 3
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
//
// The award-notice family's Bulgarian keys are named for the law that routes to
// them, which is what `resolveConcessionPublicationFormKeys` switches on.
// `bg:concession-amendment-notice` is the exception and is named for neither a
// law nor an official form code, because it is the first Bulgarian form that
// belongs to neither: one specification — «Обявление за изменение на възложена
// концесия», чл. 50, ал. 1, т. 4 and Приложение № 9 към чл. 141, ал. 3 от ЗК —
// serves ЗК below the threshold, ЗК above it on a ground that obliges no Official
// Journal notice, and ЗУЧК, so a key named for one of the three would be false
// for the other two (docs/adr/0013-concession-amendment-publication-forms.md).
//
// The ЗПБ and ЗВ keys are named for what the form does rather than for a notice,
// because the form is not one: it is never published anywhere and its act is
// opening the concession's lot. An amendment fills the same form again as a
// corrigendum, so there is no separate amendment key for these laws
// (docs/adr/0014-zpb-zv-concession-lot-forms.md). The Приложение № 4 key
// follows the same convention for the same reason
// (docs/adr/0023-zk-annex4-exception-concessions.md).
export const ConcessionPublicationFormKey = {
    TedAwardNotice: "ted:can-32",
    TedLightRegimeAwardNotice: "ted:can-social-35",
    BgZkAwardNotice: "bg:zk-concession-award-notice",
    BgZuchkAwardNotice: "bg:zuchk-concession-award-notice",
    BgZpbOpenConcessionLot: "bg:zpb-open-concession-lot",
    BgZvOpenConcessionLot: "bg:zv-open-concession-lot",
    BgZkAnnex4OpenConcessionLot: "bg:zk-annex4-open-concession-lot",
    TedAmendmentNotice: "ted:can-modif-40",
    BgConcessionAmendmentNotice: "bg:concession-amendment-notice",
} as const;

export type ConcessionPublicationFormKey =
    (typeof ConcessionPublicationFormKey)[keyof typeof ConcessionPublicationFormKey];

export function isValidConcessionPublicationFormKey(
    value: string,
): value is ConcessionPublicationFormKey {
    return Object.values(ConcessionPublicationFormKey).includes(
        value as ConcessionPublicationFormKey,
    );
}

// The Bulgarian notices this provider serves. Three naming conventions live
// here, deliberately. `bg:bgp001` is the official form code, kept as it is
// because its 236 `str_bg_form_bgp001_*` keywords are minted from the key and a
// rename would drop and re-seed every translation (ADR 0008). The concession
// award notices are named for the law that routes to them, which is what
// `resolveConcessionPublicationFormKeys` switches on. And the amendment notice is
// named for neither, because one specification — «Обявление за изменение на
// възложена концесия» — serves ЗК below the threshold, ЗК above it on a ground
// that obliges no Official Journal notice, and ЗУЧК, so a key named for one of
// the three would be false for the other two
// (docs/adr/0013-concession-amendment-publication-forms.md).
//
// The three open-lot Формуляри are named for what the form does rather than for
// a notice, because they are not notices: no statute publishes them anywhere,
// and their only act is opening the concession's lot in the registry. They
// serve the award-notice and the amendment routing case alike — an amendment
// fills the same form again as a corrigendum
// (docs/adr/0014-zpb-zv-concession-lot-forms.md,
// docs/adr/0023-zk-annex4-exception-concessions.md).
//
// The execution-info form is a yearly report rather than a notice: one key for
// every concession law, filed any number of times, numbered by nothing and
// gated on the law inside the definition itself
// (docs/adr/0026-concession-execution-info-forms.md).
//
// The repeat procedure notice is named for what it is, as the open-lot
// Формуляри are: one notice for a repeat above and below the threshold alike,
// with no official form code of its own to carry
// (docs/adr/0033-repeat-procedure-notice.md).
export const BgPublicationFormKey = {
    ProcedureOpeningNotice: "bg:bgp001",
    ZkConcessionAwardNotice: "bg:zk-concession-award-notice",
    ZuchkConcessionAwardNotice: "bg:zuchk-concession-award-notice",
    ConcessionAmendmentNotice: "bg:concession-amendment-notice",
    ZpbOpenConcessionLot: "bg:zpb-open-concession-lot",
    ZvOpenConcessionLot: "bg:zv-open-concession-lot",
    ZkAnnex4OpenConcessionLot: "bg:zk-annex4-open-concession-lot",
    ConcessionExecutionInfo: "bg:concession-execution-info",
    RepeatProcedureNotice: "bg:repeat-procedure-notice",
} as const;

export type BgPublicationFormKey =
    (typeof BgPublicationFormKey)[keyof typeof BgPublicationFormKey];

export const bgFormKeyPrefix = "bg:";

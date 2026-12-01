import { type Keyword, str } from "@/building-blocks/application/localization";
import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared";
import { ProcedurePublicationKind } from "../domain/procedure-publication-kind";

const formTitleKeywords: Readonly<Record<string, Keyword>> = {
    [TedPublicationFormKey.ConcessionNotice]:
        str.procedures.publication.formNames.tedCn19,
    [TedPublicationFormKey.PriorInformationNotice]:
        str.procedures.publication.formNames.tedPinCfcSocial14,
    [BgPublicationFormKey.ProcedureOpeningNotice]:
        str.procedures.publication.formNames.bgp001,
    [BgPublicationFormKey.RepeatProcedureNotice]:
        str.procedures.publication.formNames.repeatProcedureNotice,
};

const corrigendumTitleKeywords: Readonly<Record<string, Keyword>> = {
    [TedPublicationFormKey.ConcessionNotice]:
        str.procedures.publication.formNames.tedCn19Corrigendum,
    [TedPublicationFormKey.PriorInformationNotice]:
        str.procedures.publication.formNames.tedPinCfcSocial14Corrigendum,
    [BgPublicationFormKey.ProcedureOpeningNotice]:
        str.procedures.publication.formNames.bgp001CorrigendumNotice,
    [BgPublicationFormKey.RepeatProcedureNotice]:
        str.procedures.publication.formNames.repeatProcedureNoticeCorrigendum,
};

// A below-threshold corrigendum is one publication named for its correction
// notice, while the whole-notice rendering of its form is that correction's
// consolidated version (docs/adr/0036-bg-procedure-corrigendum-notice-document.md).
const corrigendumDocumentTitleKeywords: Readonly<Record<string, Keyword>> = {
    ...corrigendumTitleKeywords,
    [BgPublicationFormKey.ProcedureOpeningNotice]:
        str.procedures.publication.formNames.bgp001CorrigendumConsolidated,
};

// A corrigendum reuses the notice's form key, so it is titled by kind rather than
// key — otherwise it would read as a second concession notice.
export function publicationFormTitleKeyword(
    formKey: string,
    kind: ProcedurePublicationKind = ProcedurePublicationKind.ConcessionNotice,
): Keyword {
    const titleKeywords =
        kind === ProcedurePublicationKind.Corrigendum
            ? corrigendumTitleKeywords
            : formTitleKeywords;

    return titleKeywords[formKey] ?? str.procedures.detail.nav.publicationForm;
}

// The title printed in the form's whole-notice document. It is the stored
// document's own name, so a wrong one is a false statement inside a permanent
// artifact.
export function publicationFormDocumentTitleKeyword(
    formKey: string,
    kind: ProcedurePublicationKind = ProcedurePublicationKind.ConcessionNotice,
): Keyword {
    const titleKeywords =
        kind === ProcedurePublicationKind.Corrigendum
            ? corrigendumDocumentTitleKeywords
            : formTitleKeywords;

    return titleKeywords[formKey] ?? str.procedures.detail.nav.publicationForm;
}

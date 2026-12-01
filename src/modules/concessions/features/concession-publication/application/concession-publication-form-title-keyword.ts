import { type Keyword, str } from "@/building-blocks/application/localization";
import {
    ConcessionPublicationFormKey,
    isValidConcessionPublicationFormKey,
} from "../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../domain/concession-publication-kind";

// One title per form. The TED notices carry the names TED itself publishes
// under; the Bulgarian notices share one name per notice family, since the card
// distinguishes award from amendment while the per-law wording lives in each
// definition's own title. The open-lot Формуляри are titled by kind as well as
// key, because an amendment reuses the opening form's key as a corrigendum and
// the two instances must not read as the same record
// (docs/adr/0014-zpb-zv-concession-lot-forms.md).
const formTitleKeywords: Readonly<
    Record<ConcessionPublicationFormKey, Keyword>
> = {
    [ConcessionPublicationFormKey.TedAwardNotice]:
        str.concessions.publication.formNames.tedCan32,
    [ConcessionPublicationFormKey.TedLightRegimeAwardNotice]:
        str.concessions.publication.formNames.tedCanSocial35,
    [ConcessionPublicationFormKey.BgZkAwardNotice]:
        str.concessions.publication.formNames.bgAwardNotice,
    [ConcessionPublicationFormKey.BgZuchkAwardNotice]:
        str.concessions.publication.formNames.bgAwardNotice,
    [ConcessionPublicationFormKey.BgZpbOpenConcessionLot]:
        str.concessions.publication.formNames.zpbOpenConcessionLot,
    [ConcessionPublicationFormKey.BgZvOpenConcessionLot]:
        str.concessions.publication.formNames.zvOpenConcessionLot,
    [ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot]:
        str.concessions.publication.formNames.zkAnnex4OpenConcessionLot,
    [ConcessionPublicationFormKey.TedAmendmentNotice]:
        str.concessions.publication.formNames.tedCanModif40,
    [ConcessionPublicationFormKey.BgConcessionAmendmentNotice]:
        str.concessions.publication.formNames.bgAmendmentNotice,
};

const lotFormAmendmentTitleFormKeys: ReadonlySet<string> = new Set<string>([
    ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
    ConcessionPublicationFormKey.BgZvOpenConcessionLot,
    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
]);

export function concessionPublicationFormTitleKeyword(
    formKey: string,
    kind: ConcessionPublicationKind = ConcessionPublicationKind.AwardNotice,
): Keyword {
    if (
        kind === ConcessionPublicationKind.AmendmentNotice &&
        lotFormAmendmentTitleFormKeys.has(formKey)
    ) {
        return str.concessions.publication.formNames.lotFormAmendment;
    }

    return isValidConcessionPublicationFormKey(formKey)
        ? formTitleKeywords[formKey]
        : str.concessions.detail.steps.publicationFormTitle;
}

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import {
    type ConcessionLaw,
    isLotFormConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";

// A ЗПБ/ЗВ concession's forms step lists Формуляри rather than notices — the
// form is never published anywhere (docs/adr/0014-zpb-zv-concession-lot-forms.md).
// A concession under Приложение № 4 lists its Формуляр and, above the
// threshold, a TED notice beside it
// (docs/adr/0023-zk-annex4-exception-concessions.md).
export function concessionFormsStepKeyword(
    law: ConcessionLaw,
    origin: ConcessionOrigin,
): Keyword {
    if (origin === ConcessionOrigin.Annex4Exception) {
        return str.concessions.detail.nav.formsAndNotices;
    }

    return isLotFormConcessionLaw(law)
        ? str.concessions.detail.nav.forms
        : str.concessions.detail.nav.publicationForm;
}

import type {
    Keyword,
    Translator,
} from "@/building-blocks/application/localization";
import { type Result, success } from "@/building-blocks/domain/result";
import { isInternalOnlyPublicationFormKey } from "@/building-blocks/publication-forms-shared";
import {
    type PublicationFormOutcomeCopy,
    type PublicationStepRow,
    toPublicationFormOutcome,
} from "@/components/common/publication-step";
import type { ConcessionPublicationSubmitState } from "../../application/get-concession-publication-submit-state/get-concession-publication-submit-state";
import { concessionPublicationStepLabels } from "./concession-publication-step-labels";
import { ValidateConcessionPublicationFormButton } from "./validate-concession-publication-form-button";

// The checklist rows for the forms a publication step requires: one row under
// the step's own title while the set is a single form, one row per form, each
// under its own title, when a concession under Приложение № 4 above the
// threshold publishes its Формуляр and its TED notice together
// (docs/adr/0023-zk-annex4-exception-concessions.md). A form not yet certified
// carries the button that certifies it, so the step can be unblocked here.
export function toPublicationFormStepRows({
    result,
    titleKeyword,
    href,
    copy,
    isLotForm,
    t,
}: {
    readonly result: Result<ConcessionPublicationSubmitState>;
    readonly titleKeyword: Keyword;
    readonly href: string;
    readonly copy: PublicationFormOutcomeCopy;
    readonly isLotForm?: boolean;
    readonly t: Translator;
}): PublicationStepRow[] {
    if (!result.isSuccess) {
        return [
            {
                titleKeyword,
                href,
                ...toPublicationFormOutcome(
                    result,
                    concessionPublicationStepLabels,
                    copy,
                    t,
                ),
            },
        ];
    }

    const { forms } = result.value;
    const isSingleForm = forms.length === 1;

    return forms.map((form) => ({
        titleKeyword: isSingleForm ? titleKeyword : form.formTitleKeyword,
        href,
        ...toPublicationFormOutcome(
            success({ readyToSubmit: form.readyToSubmit }),
            concessionPublicationStepLabels,
            copy,
            t,
        ),
        action: form.readyToSubmit.isSuccess ? undefined : (
            <ValidateConcessionPublicationFormButton
                concessionPublicationId={form.concessionPublicationId}
                isLotForm={
                    isSingleForm
                        ? isLotForm
                        : isInternalOnlyPublicationFormKey(form.formKey)
                }
            />
        ),
    }));
}

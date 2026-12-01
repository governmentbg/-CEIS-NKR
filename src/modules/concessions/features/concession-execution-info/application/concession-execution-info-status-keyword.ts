import { type Keyword, str } from "@/building-blocks/application/localization";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { publicationFormStatusKeyword } from "@/building-blocks/publication-forms-shared/presentation";

// The report walks the shared pipeline, but its checkpoint and transients are
// named for what they are to the officer — «Готов за публикуване», «Публикува
// се» — rather than for a hand-over to a publisher that does not exist. Every
// other status keeps the shared label
// (docs/adr/0026-concession-execution-info-forms.md).
const overrides: Partial<Record<PublicationFormStatus, Keyword>> = {
    [PublicationFormStatus.ReadyToSubmit]:
        str.concessions.executionInfo.statuses.readyToSubmit,
    [PublicationFormStatus.Submitting]:
        str.concessions.executionInfo.statuses.submitting,
    [PublicationFormStatus.Submitted]:
        str.concessions.executionInfo.statuses.submitted,
};

export function concessionExecutionInfoStatusKeyword(
    status: PublicationFormStatus,
): Keyword {
    return overrides[status] ?? publicationFormStatusKeyword(status);
}

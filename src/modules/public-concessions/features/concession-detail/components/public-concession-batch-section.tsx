import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { ConcessionStatusBadge } from "@/components/common/concession-status-badge";
import { NkrFieldValue } from "@/components/common/nkr-field-value";
import type { PublicConcessionDetail } from "../infrastructure/models/public-concession-detail-read-models";
import { PublicConcessionDetailSection } from "./public-concession-detail-section";

export function PublicConcessionBatchSection({
    detail,
    t,
}: {
    readonly detail: PublicConcessionDetail;
    readonly t: Translator;
}) {
    const labels = str.concessions.publicDetail.batch;

    return (
        <PublicConcessionDetailSection id="batch" title={t(labels.title)}>
            <div className="grid gap-4 rounded-lg border border-blacks-200 p-4 md:grid-cols-[auto_1fr] md:gap-x-10">
                <NkrFieldValue
                    label={t(labels.publicationNumber)}
                    value={
                        <span className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">
                                {detail.publicationNumber}
                            </span>
                            <ConcessionStatusBadge status={detail.status} />
                        </span>
                    }
                />
                <NkrFieldValue
                    label={t(labels.concessionName)}
                    value={detail.concessionName}
                />
            </div>
        </PublicConcessionDetailSection>
    );
}

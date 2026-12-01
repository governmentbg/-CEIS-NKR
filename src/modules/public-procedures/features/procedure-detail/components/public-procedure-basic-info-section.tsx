import Link from "next/link";

import {
    formatAmount,
    formatDateTime,
} from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { ConcessionStatusBadge } from "@/components/common/concession-status-badge";
import { NkrFieldValue } from "@/components/common/nkr-field-value";
import { ProcedureStatusBadge } from "@/components/common/procedure-status-badge";
import {
    concessionKindKeywords,
    concessionSubjectKeywords,
    PublicProcedureThresholdBadge,
    procedureTypeKeywords,
    toConcessionKind,
} from "../../procedure-register";
import type { PublicProcedureDetail } from "../infrastructure/models/public-procedure-detail-read-models";
import { PublicProcedureDetailSection } from "./public-procedure-detail-section";

// The label already names the euro, so a closed migrated procedure adds only
// its BGN original in brackets.
function formatEstimatedValue(
    detail: PublicProcedureDetail,
    locale: CultureType,
    t: Translator,
): string | null {
    if (detail.estimatedValueEur === null) {
        return null;
    }

    const eur = formatAmount(detail.estimatedValueEur, locale);
    if (detail.estimatedValueBgn === null) {
        return eur;
    }

    return t(str.common.migratedRecord.amountWithBgn, {
        eur,
        bgn: formatAmount(detail.estimatedValueBgn, locale),
    });
}

export function PublicProcedureBasicInfoSection({
    detail,
    locale,
    t,
}: {
    readonly detail: PublicProcedureDetail;
    readonly locale: CultureType;
    readonly t: Translator;
}) {
    const labels = str.procedures.publicDetail.basicInfo;
    const concession = detail.concession;
    const concessionKind = detail.concedentType
        ? toConcessionKind(detail.concedentType, detail.isJointConcession)
        : null;

    return (
        <PublicProcedureDetailSection id="basic" title={t(labels.title)}>
            <div className="grid gap-x-6 gap-y-4 rounded-lg border border-blacks-200 p-4 md:grid-cols-2 lg:grid-cols-3">
                <NkrFieldValue
                    label={t(labels.status)}
                    value={<ProcedureStatusBadge status={detail.status} />}
                />
                <NkrFieldValue
                    label={t(labels.europeanThreshold)}
                    value={
                        <PublicProcedureThresholdBadge
                            isAboveEuropeanThreshold={
                                detail.isAboveEuropeanThreshold
                            }
                        />
                    }
                />
                <NkrFieldValue
                    label={t(labels.relatedConcession)}
                    value={
                        concession ? (
                            <span className="flex flex-wrap items-center gap-2">
                                <Link
                                    className="font-semibold text-blue-700 underline underline-offset-2"
                                    href={`/concessions/${concession.id}`}
                                >
                                    {concession.publicationNumber}
                                </Link>
                                <ConcessionStatusBadge
                                    status={concession.status}
                                />
                            </span>
                        ) : null
                    }
                />
                <NkrFieldValue
                    label={t(labels.concessionKind)}
                    value={
                        concessionKind
                            ? t(concessionKindKeywords[concessionKind])
                            : null
                    }
                />
                <NkrFieldValue
                    label={t(labels.procedureType)}
                    value={
                        detail.procedureType
                            ? t(procedureTypeKeywords[detail.procedureType])
                            : null
                    }
                />
                <NkrFieldValue
                    label={t(labels.concessionSubject)}
                    value={
                        detail.concessionSubjectType
                            ? t(
                                  concessionSubjectKeywords[
                                      detail.concessionSubjectType
                                  ],
                              )
                            : null
                    }
                />
                <NkrFieldValue
                    label={t(labels.concedent)}
                    value={detail.concedentName}
                />
                {/* Every concedent of a joint concession conducts it, so the
                    others are named rather than left implicit behind the
                    "joint" kind. */}
                {detail.jointConcedentNames.length === 0 ? null : (
                    <NkrFieldValue
                        label={t(labels.jointConcedent)}
                        value={detail.jointConcedentNames.join(", ")}
                    />
                )}
                <NkrFieldValue
                    label={t(labels.submissionDeadline)}
                    value={
                        detail.submissionDeadline
                            ? formatDateTime(detail.submissionDeadline)
                            : null
                    }
                />
                <NkrFieldValue
                    label={t(labels.estimatedValue)}
                    value={formatEstimatedValue(detail, locale, t)}
                />
                <NkrFieldValue
                    label={t(labels.maxDuration)}
                    value={
                        detail.maxDurationMonths === null
                            ? null
                            : t(labels.maxDurationMonths, {
                                  months: detail.maxDurationMonths,
                              })
                    }
                />
                {detail.subjectShortDescription === null ? null : (
                    <div className="md:col-span-2 lg:col-span-3">
                        <NkrFieldValue
                            label={t(labels.subjectDescription)}
                            value={detail.subjectShortDescription}
                        />
                    </div>
                )}
            </div>
        </PublicProcedureDetailSection>
    );
}

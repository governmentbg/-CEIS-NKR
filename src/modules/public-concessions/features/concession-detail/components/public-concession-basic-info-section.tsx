import Link from "next/link";

import { formatAmount, formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { isSpecialConcessionLaw } from "@/building-blocks/domain/concession-law";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { NkrFieldValue } from "@/components/common/nkr-field-value";
import {
    concessionKindKeywords,
    concessionSubjectKeywords,
    objectLocationText,
    PublicConcessionStatus,
    PublicConcessionThresholdBadge,
    toConcessionKind,
} from "../../concession-register";
import type { PublicConcessionDetail } from "../infrastructure/models/public-concession-detail-read-models";
import { publicConcessionLawKeywords } from "./public-concession-detail-labels";
import { PublicConcessionDetailSection } from "./public-concession-detail-section";

const labels = str.concessions.publicDetail.basicInfo;

// The label already names the euro, so a closed migrated concession adds only
// its BGN original in brackets.
function formatContractValue(
    detail: PublicConcessionDetail,
    locale: CultureType,
    t: Translator,
): string | null {
    if (detail.contractValueEur === null) {
        return null;
    }

    const eur = formatAmount(detail.contractValueEur, locale);
    if (detail.contractValueBgn === null) {
        return eur;
    }

    return t(str.common.migratedRecord.amountWithBgn, {
        eur,
        bgn: formatAmount(detail.contractValueBgn, locale),
    });
}

// A special-law concession is described by its publication form, so the page
// shows none of the basic data its law hides
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
function ConcessionaireAndContractFields({
    detail,
    locale,
    t,
}: {
    readonly detail: PublicConcessionDetail;
    readonly locale: CultureType;
    readonly t: Translator;
}) {
    if (isSpecialConcessionLaw(detail.law)) {
        return null;
    }

    return (
        <>
            <NkrFieldValue
                label={t(labels.concessionaire)}
                value={detail.concessionaireName}
            />
            <NkrFieldValue
                label={t(labels.location)}
                value={objectLocationText(detail.placesOfPerformance, locale)}
            />
            <NkrFieldValue
                label={t(labels.contractValue)}
                value={formatContractValue(detail, locale, t)}
            />
            <NkrFieldValue
                label={t(labels.contractSignedOn)}
                value={
                    detail.contractSignedOn
                        ? formatDate(detail.contractSignedOn)
                        : null
                }
            />
            <NkrFieldValue
                label={t(labels.contractStartsOn)}
                value={
                    detail.contractStartsOn
                        ? formatDate(detail.contractStartsOn)
                        : null
                }
            />
            <NkrFieldValue
                label={t(labels.contractDuration)}
                value={
                    detail.contractDurationMonths === null
                        ? null
                        : t(labels.contractDurationMonths, {
                              months: detail.contractDurationMonths,
                          })
                }
            />
        </>
    );
}

function DescriptionFields({
    detail,
    t,
}: {
    readonly detail: PublicConcessionDetail;
    readonly t: Translator;
}) {
    if (isSpecialConcessionLaw(detail.law)) {
        return null;
    }

    return (
        <>
            {detail.subjectShortDescription === null ? null : (
                <div className="md:col-span-2 lg:col-span-3">
                    <NkrFieldValue
                        label={t(labels.subjectDescription)}
                        value={detail.subjectShortDescription}
                    />
                </div>
            )}
            {detail.objectShortDescription === null ? null : (
                <div className="md:col-span-2 lg:col-span-3">
                    <NkrFieldValue
                        label={t(labels.objectDescription)}
                        value={detail.objectShortDescription}
                    />
                </div>
            )}
            {detail.concessionTerritory === null ? null : (
                <div className="md:col-span-2 lg:col-span-3">
                    <NkrFieldValue
                        label={t(labels.concessionTerritory)}
                        value={detail.concessionTerritory}
                    />
                </div>
            )}
        </>
    );
}

export function PublicConcessionBasicInfoSection({
    detail,
    locale,
    t,
}: {
    readonly detail: PublicConcessionDetail;
    readonly locale: CultureType;
    readonly t: Translator;
}) {
    const procedure = detail.procedure;
    const concessionKind = detail.concedentType
        ? toConcessionKind(detail.concedentType, detail.isJointConcession)
        : null;

    return (
        <PublicConcessionDetailSection id="basic" title={t(labels.title)}>
            <div className="grid gap-x-6 gap-y-4 rounded-lg border border-blacks-200 p-4 md:grid-cols-2 lg:grid-cols-3">
                <NkrFieldValue
                    label={t(labels.europeanThreshold)}
                    value={
                        detail.isAboveEuropeanThreshold === null ? null : (
                            <PublicConcessionThresholdBadge
                                isAboveEuropeanThreshold={
                                    detail.isAboveEuropeanThreshold
                                }
                            />
                        )
                    }
                />
                <NkrFieldValue
                    label={t(labels.relatedProcedure)}
                    value={
                        procedure ? (
                            <Link
                                className="font-semibold text-blue-700 underline underline-offset-2"
                                href={`/procedures/${procedure.id}`}
                            >
                                {procedure.publicationNumber}
                            </Link>
                        ) : null
                    }
                />
                <NkrFieldValue
                    label={t(labels.law)}
                    value={t(publicConcessionLawKeywords[detail.law])}
                />
                {/* The ground itself is form-only and never public; the line
                    says only that the concession was awarded without a
                    procedure (docs/adr/0023-zk-annex4-exception-concessions.md). */}
                {detail.isAnnex4Exception && (
                    <NkrFieldValue
                        label={t(labels.legalBasis)}
                        value={t(labels.annex4LegalBasis)}
                    />
                )}
                <NkrFieldValue
                    label={t(labels.concessionKind)}
                    value={
                        concessionKind
                            ? t(concessionKindKeywords[concessionKind])
                            : null
                    }
                />
                <NkrFieldValue
                    label={t(labels.concessionSubject)}
                    value={t(
                        concessionSubjectKeywords[detail.concessionSubjectType],
                    )}
                />
                <NkrFieldValue
                    label={t(labels.concedent)}
                    value={detail.concedentName}
                />
                {/* Every concedent of a joint concession granted it, so the
                    others are named rather than left implicit behind the
                    "joint" kind. */}
                {detail.jointConcedentNames.length === 0 ? null : (
                    <NkrFieldValue
                        label={t(labels.jointConcedent)}
                        value={detail.jointConcedentNames.join(", ")}
                    />
                )}
                <ConcessionaireAndContractFields
                    detail={detail}
                    locale={locale}
                    t={t}
                />
                {detail.status === PublicConcessionStatus.Terminated && (
                    <NkrFieldValue
                        label={t(labels.terminatedOn)}
                        value={
                            detail.terminatedOn === null
                                ? t(str.common.migratedRecord.noData)
                                : formatDate(detail.terminatedOn)
                        }
                    />
                )}
                <DescriptionFields detail={detail} t={t} />
            </div>
        </PublicConcessionDetailSection>
    );
}

import Link from "next/link";

import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { ConcessionStatusBadge } from "@/components/common/concession-status-badge";
import { ProcedureBatchStatusBadge } from "@/components/common/procedure-batch-status-badge";
import { ProcedureBatchTimelineBadge } from "@/components/common/procedure-batch-timeline-badge";
import { ProcedureStatusBadge } from "@/components/common/procedure-status-badge";
import { cn } from "@/components/lib/utils";
import { toConcessionKind } from "../domain/public-procedure-register-query";
import type { PublicProcedureRegisterItem } from "../infrastructure/models/public-procedure-register-read-models";
import { toPublicBatchTimelineEntries } from "./public-batch-timeline-entries";
import {
    concessionKindKeywords,
    concessionSubjectKeywords,
    procedureTypeKeywords,
} from "./public-procedure-labels";
import { PublicProcedureThresholdBadge } from "./public-procedure-threshold-badge";

function CardField({
    label,
    className,
    children,
}: {
    readonly label: string;
    readonly className?: string;
    /**
     * When absent the field renders an empty cell rather than nothing at all,
     * so the columns of neighbouring cards stay aligned.
     */
    readonly children?: React.ReactNode;
}) {
    return (
        <div className={cn("grid content-start gap-1", className)}>
            {children == null ? null : (
                <>
                    <span className="text-blue-600 text-sm">{label}</span>
                    <span className="grid gap-0.5 text-base font-semibold">
                        {children}
                    </span>
                </>
            )}
        </div>
    );
}

export function PublicProcedureCard({
    item,
    t,
}: {
    readonly item: PublicProcedureRegisterItem;
    readonly t: Translator;
}) {
    const noData = t(str.procedures.publicRegister.card.noData);
    const concession = item.concession;
    const concessionKind = item.concedentType
        ? toConcessionKind(item.concedentType, item.isJointConcession)
        : null;

    return (
        <li className="grid rounded-lg">
            <div className="grid gap-4 bg-blue-50 p-2.5 md:grid-cols-2 lg:grid-cols-4">
                <CardField
                    label={t(
                        str.procedures.publicRegister.card
                            .publicationNumberAndDate,
                    )}
                >
                    {/* The registry number already ends in the publication
                        date, so the date is not repeated beneath it; the file's
                        own status goes there instead. */}
                    <Link
                        className="font-bold text-blue-700 text-xl underline underline-offset-2"
                        href={`/procedures/${item.id}`}
                    >
                        {item.publicationNumber ?? noData}
                    </Link>
                    {item.batchStatus === null ? null : (
                        <span className="flex flex-wrap items-center gap-1.5">
                            <ProcedureBatchStatusBadge
                                status={item.batchStatus}
                            />
                            <ProcedureBatchTimelineBadge
                                currentProcedureId={item.id}
                                entries={toPublicBatchTimelineEntries(
                                    item.batchProcedures,
                                )}
                            />
                        </span>
                    )}
                </CardField>
                <CardField
                    label={t(
                        str.procedures.publicRegister.card.relatedConcession,
                    )}
                >
                    {concession ? (
                        <Link
                            className="font-bold text-blue-700 text-xl underline underline-offset-2"
                            href={`/concessions/${concession.id}`}
                        >
                            {concession.publicationNumber}
                        </Link>
                    ) : null}
                </CardField>
                <CardField
                    label={t(
                        str.procedures.publicRegister.card.europeanThreshold,
                    )}
                >
                    <PublicProcedureThresholdBadge
                        isAboveEuropeanThreshold={item.isAboveEuropeanThreshold}
                    />
                </CardField>
                <CardField
                    label={t(
                        str.procedures.publicRegister.card.registryFileStatus,
                    )}
                >
                    {concession ? (
                        <ConcessionStatusBadge status={concession.status} />
                    ) : null}
                </CardField>
            </div>
            {/* The concession name is a whole sentence, so it keeps a column of
                its own alongside the paired fields rather than wrapping under
                them. */}
            <div className="grid gap-x-4 gap-y-3 bg-blacks-50 p-2.5 md:grid-cols-2 lg:grid-cols-4">
                <CardField
                    className="lg:row-span-2"
                    label={t(str.procedures.publicRegister.card.concessionName)}
                >
                    {item.concessionName}
                </CardField>
                <CardField
                    label={t(str.procedures.publicRegister.card.concessionKind)}
                >
                    {concessionKind
                        ? t(concessionKindKeywords[concessionKind])
                        : noData}
                </CardField>
                <CardField
                    label={t(str.procedures.publicRegister.card.procedure)}
                >
                    <span>
                        <ProcedureStatusBadge status={item.status} />
                    </span>
                </CardField>
                <CardField
                    label={t(str.procedures.publicRegister.card.procedureType)}
                >
                    {item.procedureType
                        ? t(procedureTypeKeywords[item.procedureType])
                        : noData}
                </CardField>
                <CardField
                    label={t(
                        str.procedures.publicRegister.card.concessionSubject,
                    )}
                >
                    {item.concessionSubjectType
                        ? t(
                              concessionSubjectKeywords[
                                  item.concessionSubjectType
                              ],
                          )
                        : noData}
                </CardField>
                <CardField
                    label={t(str.procedures.publicRegister.card.concedent)}
                >
                    {item.concedentName || noData}
                </CardField>
                {/* Every concedent of a joint concession conducts it, and a
                    concedent search matches any of them, so the others are named
                    rather than left implicit behind the "joint" kind. */}
                {item.jointConcedentNames.length === 0 ? null : (
                    <CardField
                        label={t(
                            str.procedures.publicRegister.card.jointConcedent,
                        )}
                    >
                        {item.jointConcedentNames.join(", ")}
                    </CardField>
                )}
            </div>
        </li>
    );
}

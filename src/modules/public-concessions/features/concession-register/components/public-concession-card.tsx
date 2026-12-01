import Link from "next/link";

import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { ConcessionStatusBadge } from "@/components/common/concession-status-badge";
import { cn } from "@/components/lib/utils";
import { toConcessionKind } from "../domain/public-concession-register-query";
import type { PublicConcessionRegisterItem } from "../infrastructure/models/public-concession-register-read-models";
import {
    concessionKindKeywords,
    concessionSubjectKeywords,
} from "./public-concession-labels";
import { objectLocationText } from "./public-concession-object-location";
import { PublicConcessionThresholdBadge } from "./public-concession-threshold-badge";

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

export function PublicConcessionCard({
    item,
    locale,
    t,
}: {
    readonly item: PublicConcessionRegisterItem;
    readonly locale: CultureType;
    readonly t: Translator;
}) {
    const labels = str.concessions.publicRegister.card;
    const noData = t(labels.noData);
    const concessionKind = item.concedentType
        ? toConcessionKind(item.concedentType, item.isJointConcession)
        : null;
    const locationText = objectLocationText(item.placesOfPerformance, locale);

    return (
        <li className="grid rounded-lg">
            <div className="grid gap-4 bg-blue-50 p-2.5 md:grid-cols-2 lg:grid-cols-4">
                <CardField label={t(labels.publicationNumberAndDate)}>
                    {/* The registry number already ends in the opening date, so
                        the date is not repeated beneath it. */}
                    <Link
                        className="font-bold text-blue-700 text-xl underline underline-offset-2"
                        href={`/concessions/${item.id}`}
                    >
                        {item.publicationNumber}
                    </Link>
                </CardField>
                <CardField label={t(labels.relatedProcedure)}>
                    {item.procedure ? (
                        <Link
                            className="font-bold text-blue-700 text-xl underline underline-offset-2"
                            href={`/procedures/${item.procedure.id}`}
                        >
                            {item.procedure.publicationNumber}
                        </Link>
                    ) : null}
                </CardField>
                <CardField label={t(labels.europeanThreshold)}>
                    {item.isAboveEuropeanThreshold === null ? null : (
                        <PublicConcessionThresholdBadge
                            isAboveEuropeanThreshold={
                                item.isAboveEuropeanThreshold
                            }
                        />
                    )}
                </CardField>
                <CardField label={t(labels.registryFileStatus)}>
                    <ConcessionStatusBadge status={item.status} />
                </CardField>
            </div>
            {/* The concession name is a whole sentence, so it keeps a column of
                its own alongside the paired fields rather than wrapping under
                them. */}
            <div className="grid gap-x-4 gap-y-3 bg-blacks-50 p-2.5 md:grid-cols-2 lg:grid-cols-4">
                <CardField
                    className="lg:row-span-2"
                    label={t(labels.concessionName)}
                >
                    {item.concessionName}
                </CardField>
                <CardField label={t(labels.concessionKind)}>
                    {concessionKind
                        ? t(concessionKindKeywords[concessionKind])
                        : noData}
                </CardField>
                <CardField label={t(labels.concedent)}>
                    {item.concedentName || noData}
                </CardField>
                <CardField label={t(labels.concessionSubject)}>
                    {t(concessionSubjectKeywords[item.concessionSubjectType])}
                </CardField>
                {/* Every concedent of a joint concession granted it, and a
                    concedent search matches any of them, so the others are named
                    rather than left implicit behind the "joint" kind. */}
                {item.jointConcedentNames.length === 0 ? null : (
                    <CardField label={t(labels.jointConcedent)}>
                        {item.jointConcedentNames.join(", ")}
                    </CardField>
                )}
                {item.concessionaireName === null ? null : (
                    <CardField label={t(labels.concessionaire)}>
                        {item.concessionaireName}
                    </CardField>
                )}
                {locationText === null ? null : (
                    <CardField label={t(labels.location)}>
                        {locationText}
                    </CardField>
                )}
            </div>
        </li>
    );
}

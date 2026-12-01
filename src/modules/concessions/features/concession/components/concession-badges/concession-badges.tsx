"use client";

import { IconArrowDown, IconArrowUp } from "@tabler/icons-react";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import type { ConcessionStatusBadgeStatus } from "@/components/common/concession-status-badge-config";
import { cn } from "@/components/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { ConcessionStatus } from "../../domain/concession-status";

// The shared badge cannot import this module's status, so it mirrors it. The
// constraint below is what enforces the mirror: a union that resolves to `false`
// fails to satisfy `true`, so adding a status on either side breaks the build
// until both carry it.
type Assert<TParity extends true> = TParity;

type AssertBadgeCoversStatus = Assert<
    ConcessionStatus extends ConcessionStatusBadgeStatus ? true : false
>;
type AssertStatusCoversBadge = Assert<
    ConcessionStatusBadgeStatus extends ConcessionStatus ? true : false
>;
export type ConcessionStatusesMatch = AssertBadgeCoversStatus &
    AssertStatusCoversBadge;

const lawKeywords: Record<ConcessionLaw, Keyword> = {
    [ConcessionLaw.Zk]: str.concessions.law.zk,
    [ConcessionLaw.Zuchk]: str.concessions.law.zuchk,
    [ConcessionLaw.Zpb]: str.concessions.law.zpb,
    [ConcessionLaw.Zv]: str.concessions.law.zv,
};

const abbreviatedLawKeywords: Record<ConcessionLaw, Keyword> = {
    [ConcessionLaw.Zk]: str.concessions.law.abbreviated.zk,
    [ConcessionLaw.Zuchk]: str.concessions.law.abbreviated.zuchk,
    [ConcessionLaw.Zpb]: str.concessions.law.abbreviated.zpb,
    [ConcessionLaw.Zv]: str.concessions.law.abbreviated.zv,
};

// A badge is `w-fit whitespace-nowrap`, so it cannot shrink into a fixed table
// column: it carries the law's abbreviation and keeps the full act name on the
// title, which is how the acts are cited anyway. A ЗК concession awarded under
// Приложение № 4 says so with a second badge, since nothing else on the list
// tells it apart from a procedure-born one; two short badges wrap onto two
// lines in a narrow column where one long one would overflow it.
export function ConcessionLawBadge({
    law,
    origin,
    className,
}: {
    readonly law: ConcessionLaw;
    readonly origin: ConcessionOrigin;
    readonly className?: string;
}) {
    const t = useTranslator();

    if (origin !== ConcessionOrigin.Annex4Exception) {
        return (
            <Badge
                className={className}
                title={t(lawKeywords[law])}
                variant="outline"
            >
                {t(abbreviatedLawKeywords[law])}
            </Badge>
        );
    }

    const title = t(str.concessions.law.zkAnnex4);

    return (
        <span className={cn("inline-flex flex-wrap gap-1", className)}>
            <Badge title={title} variant="outline">
                {t(abbreviatedLawKeywords[law])}
            </Badge>
            <Badge title={title} variant="outline">
                {t(str.concessions.law.abbreviated.annex4)}
            </Badge>
        </span>
    );
}

// The threshold is not applicable under the special laws and is never asked for
// there, so a null renders nothing rather than a misleading "under the
// threshold". By the schema's CHECK constraint a non-null value means the
// concession rests on ЗК, procedure-born or under Приложение № 4.
export function ConcessionThresholdBadge({
    isAboveEuropeanThreshold,
    className,
}: {
    readonly isAboveEuropeanThreshold: boolean | null;
    readonly className?: string;
}) {
    const t = useTranslator();

    if (isAboveEuropeanThreshold === null) {
        return null;
    }

    return (
        <Badge className={className} variant="outline">
            {isAboveEuropeanThreshold ? <IconArrowUp /> : <IconArrowDown />}
            {t(
                isAboveEuropeanThreshold
                    ? str.concessions.myConcessions.euThreshold.above
                    : str.concessions.myConcessions.euThreshold.below,
            )}
        </Badge>
    );
}

export function ConcessionPublicationNumberBadge({
    publicationNumber,
}: {
    readonly publicationNumber: string;
}) {
    const t = useTranslator();

    return (
        <Badge variant="outline">
            {t(str.concessions.detail.publicationNumber)} {publicationNumber}
        </Badge>
    );
}

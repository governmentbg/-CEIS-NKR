"use client";

import { IconArrowDown, IconArrowUp } from "@tabler/icons-react";
import type { VariantProps } from "class-variance-authority";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ProcedureBatchStatusBadgeStatus } from "@/components/common/procedure-batch-status-badge-config";
import type { ProcedureStatusBadgeStatus } from "@/components/common/procedure-status-badge-config";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import type { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import type { ProcedureStatus } from "../../domain/procedure-status";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

// The shared badge cannot import this module's status, so it mirrors it. The
// constraint below is what enforces the mirror: a union that resolves to `false`
// fails to satisfy `true`, so adding a status on either side breaks the build
// until both carry it.
type Assert<TParity extends true> = TParity;

type AssertBadgeCoversStatus = Assert<
    ProcedureStatus extends ProcedureStatusBadgeStatus ? true : false
>;
type AssertStatusCoversBadge = Assert<
    ProcedureStatusBadgeStatus extends ProcedureStatus ? true : false
>;
export type ProcedureStatusesMatch = AssertBadgeCoversStatus &
    AssertStatusCoversBadge;

// The same tripwire for the shared registry-file status badge.
type AssertBatchBadgeCoversStatus = Assert<
    ProcedureBatchStatus extends ProcedureBatchStatusBadgeStatus ? true : false
>;
type AssertBatchStatusCoversBadge = Assert<
    ProcedureBatchStatusBadgeStatus extends ProcedureBatchStatus ? true : false
>;
export type ProcedureBatchStatusesMatch = AssertBatchBadgeCoversStatus &
    AssertBatchStatusCoversBadge;

export function ProcedurePublicationNumberBadge({
    publicationNumber,
}: {
    readonly publicationNumber: string;
}) {
    const t = useTranslator();

    return (
        <Badge variant="outline">
            {t(str.procedures.myProcedures.publicationNumber)}{" "}
            {publicationNumber}
        </Badge>
    );
}

export function ProcedureThresholdBadge({
    isAboveEuropeanThreshold,
    className,
    variant = "outline",
}: {
    readonly isAboveEuropeanThreshold: boolean;
    readonly className?: string;
    /** Override for surfaces where the translucent default loses contrast. */
    readonly variant?: BadgeVariant;
}) {
    const t = useTranslator();

    return (
        <Badge className={className} variant={variant}>
            {isAboveEuropeanThreshold ? <IconArrowUp /> : <IconArrowDown />}
            {t(
                isAboveEuropeanThreshold
                    ? str.procedures.myProcedures.euThreshold.above
                    : str.procedures.myProcedures.euThreshold.below,
            )}
        </Badge>
    );
}

import type { VariantProps } from "class-variance-authority";

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import type { badgeVariants } from "@/components/ui/badge";
import { ConcessionSubcontractingContractStatus } from "../domain/concession-subcontracting-contract-status";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

const contractStatus = str.concessions.subcontracting.contractStatus;

const concessionSubcontractingContractStatusLabels: Readonly<
    Record<ConcessionSubcontractingContractStatus, Keyword>
> = {
    [ConcessionSubcontractingContractStatus.PendingEffective]:
        contractStatus.pendingEffective,
    [ConcessionSubcontractingContractStatus.Active]: contractStatus.active,
    [ConcessionSubcontractingContractStatus.ActivePendingTermination]:
        contractStatus.activePendingTermination,
    [ConcessionSubcontractingContractStatus.Fulfilled]:
        contractStatus.fulfilled,
    [ConcessionSubcontractingContractStatus.Expired]: contractStatus.expired,
    [ConcessionSubcontractingContractStatus.Terminated]:
        contractStatus.terminated,
};

const concessionSubcontractingContractStatusBadgeVariants: Readonly<
    Record<ConcessionSubcontractingContractStatus, BadgeVariant>
> = {
    [ConcessionSubcontractingContractStatus.PendingEffective]: "secondary",
    [ConcessionSubcontractingContractStatus.Active]: "success",
    [ConcessionSubcontractingContractStatus.ActivePendingTermination]:
        "warning",
    [ConcessionSubcontractingContractStatus.Fulfilled]: "default",
    [ConcessionSubcontractingContractStatus.Expired]: "outline",
    [ConcessionSubcontractingContractStatus.Terminated]: "destructive",
};

export function getConcessionSubcontractingContractStatusBadgeVariant(
    status: ConcessionSubcontractingContractStatus,
): BadgeVariant {
    return concessionSubcontractingContractStatusBadgeVariants[status];
}

export function getConcessionSubcontractingContractStatusLabel(
    status: ConcessionSubcontractingContractStatus,
): Keyword {
    return concessionSubcontractingContractStatusLabels[status];
}

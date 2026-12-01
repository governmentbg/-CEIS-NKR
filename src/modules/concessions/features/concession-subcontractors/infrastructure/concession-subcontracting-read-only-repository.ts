import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { ConcessionSubcontractingContractStatus } from "../domain/concession-subcontracting-contract-status";

export type ConcessionSubcontractingListEntryView = {
    readonly id: string;
    readonly value: string;
};

export type ConcessionSubcontractingContractSummary = {
    readonly id: string;
    readonly status: ConcessionSubcontractingContractStatus;
    readonly contractNumber: string;
    readonly effectiveDate: Date;
    readonly subcontractorName: string;
    readonly subcontractorRegistrationNumber: string | null;
};

export type ConcessionSubcontractingView = {
    readonly conditionsOnSubcontracting: string | null;
    readonly participantDeclaredSubcontractorsInApplication: boolean | null;
    readonly applicationSpecifiesNamedSubcontractors: boolean | null;
    readonly subcontractedSharePercentage: number | null;
    readonly activities: readonly ConcessionSubcontractingListEntryView[];
    readonly contracts: readonly ConcessionSubcontractingContractSummary[];
};

export type ConcessionSubcontractingContractUsage = {
    readonly contractId: string;
    readonly contractNumber: string;
};

const emptyView: ConcessionSubcontractingView = {
    conditionsOnSubcontracting: null,
    participantDeclaredSubcontractorsInApplication: null,
    applicationSpecifiesNamedSubcontractors: null,
    subcontractedSharePercentage: null,
    activities: [],
    contracts: [],
};

export const concessionSubcontractingReadOnlyRepository = {
    // Section 1 has no page-wide save, so its row may not exist yet even for a
    // concession with logged contracts — an empty view stands in until the
    // officer's first Section 1 save creates it.
    async findViewByConcessionId(
        concessionId: string,
    ): Promise<ConcessionSubcontractingView> {
        const [info, contracts] = await Promise.all([
            getDatabaseClient().concessionSubcontracting.findUnique({
                where: { concessionId },
                select: {
                    conditionsOnSubcontracting: true,
                    participantDeclaredSubcontractorsInApplication: true,
                    applicationSpecifiesNamedSubcontractors: true,
                    subcontractedSharePercentage: true,
                    activities: {
                        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
                        select: { id: true, value: true },
                    },
                },
            }),
            getDatabaseClient().concessionSubcontractingContract.findMany({
                where: { concessionId },
                orderBy: { createdAt: "asc" },
                select: {
                    id: true,
                    status: true,
                    contractNumber: true,
                    effectiveDate: true,
                    subcontractorName: true,
                    subcontractorRegistrationNumber: true,
                },
            }),
        ]);

        return {
            conditionsOnSubcontracting:
                info?.conditionsOnSubcontracting ??
                emptyView.conditionsOnSubcontracting,
            participantDeclaredSubcontractorsInApplication:
                info?.participantDeclaredSubcontractorsInApplication ??
                emptyView.participantDeclaredSubcontractorsInApplication,
            applicationSpecifiesNamedSubcontractors:
                info?.applicationSpecifiesNamedSubcontractors ??
                emptyView.applicationSpecifiesNamedSubcontractors,
            subcontractedSharePercentage:
                info?.subcontractedSharePercentage?.toNumber() ??
                emptyView.subcontractedSharePercentage,
            activities: info?.activities ?? emptyView.activities,
            contracts: contracts.map((contract) => ({
                ...contract,
                status: contract.status as ConcessionSubcontractingContractStatus,
            })),
        };
    },

    async findListEntryUsage(input: {
        readonly concessionId: string;
        readonly activityIds: readonly string[];
    }): Promise<readonly ConcessionSubcontractingContractUsage[]> {
        if (input.activityIds.length === 0) {
            return [];
        }

        const rows =
            await getDatabaseClient().concessionSubcontractingContract.findMany(
                {
                    where: {
                        concessionId: input.concessionId,
                        activities: {
                            some: {
                                activityId: { in: [...input.activityIds] },
                            },
                        },
                    },
                    orderBy: { createdAt: "asc" },
                    select: { id: true, contractNumber: true },
                },
            );

        return rows.map((row) => ({
            contractId: row.id,
            contractNumber: row.contractNumber,
        }));
    },
};

import Link from "next/link";

import { formatDate } from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrFieldValue } from "@/components/common/nkr-field-value";
import { Badge } from "@/components/ui/badge";
import { isActiveConcessionSubcontractingContractStatus } from "../domain/concession-subcontracting-contract-status";
import type { ConcessionSubcontractingContractSummary } from "../infrastructure/concession-subcontracting-read-only-repository";
import { AddConcessionSubcontractingContractButton } from "./add-concession-subcontracting-contract-button";
import {
    getConcessionSubcontractingContractStatusBadgeVariant,
    getConcessionSubcontractingContractStatusLabel,
} from "./concession-subcontracting-contract-status-labels";

const labels = str.concessions.subcontracting.contracts;

function subcontractorKey(
    contract: ConcessionSubcontractingContractSummary,
): string {
    return (
        contract.subcontractorRegistrationNumber?.trim() ||
        contract.subcontractorName.trim().toLowerCase()
    );
}

function countSubcontractors(
    contracts: readonly ConcessionSubcontractingContractSummary[],
): { readonly total: number; readonly active: number } {
    const activeContracts = contracts.filter((contract) =>
        isActiveConcessionSubcontractingContractStatus(contract.status),
    );

    return {
        total: new Set(contracts.map(subcontractorKey)).size,
        active: new Set(activeContracts.map(subcontractorKey)).size,
    };
}

export async function ConcessionSubcontractingContractsList({
    basePath,
    contracts,
}: {
    readonly basePath: string;
    readonly contracts: readonly ConcessionSubcontractingContractSummary[];
}) {
    const t = await getTranslator();
    const counts = countSubcontractors(contracts);

    return (
        <section className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                <div className="flex flex-col">
                    <h2 className="font-semibold text-lg">{t(labels.title)}</h2>
                    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                        <div className="flex gap-1">
                            <dt className="text-muted-foreground">
                                {t(labels.totalSubcontractors)}:
                            </dt>
                            <dd className="font-semibold">{counts.total}</dd>
                        </div>
                        <div className="flex gap-1">
                            <dt className="text-muted-foreground">
                                {t(labels.activeSubcontractors)}:
                            </dt>
                            <dd className="font-semibold">{counts.active}</dd>
                        </div>
                    </dl>
                </div>
                <AddConcessionSubcontractingContractButton
                    href={`${basePath}/contracts/new`}
                />
            </div>
            {contracts.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    {t(labels.empty)}
                </p>
            ) : (
                <ul className="grid gap-3">
                    {contracts.map((contract) => (
                        <li key={contract.id}>
                            <Link
                                className="grid h-full gap-3 rounded-lg border border-slate-200 p-4 transition-colors hover:border-blue-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-900"
                                href={`${basePath}/contracts/${contract.id}`}
                            >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="grid gap-0.5">
                                        <span className="font-semibold text-blue-900">
                                            {contract.subcontractorName}
                                        </span>
                                        <span className="text-muted-foreground text-xs">
                                            {t(labels.contractNumber)}:{" "}
                                            {contract.contractNumber}
                                        </span>
                                    </div>
                                    <Badge
                                        variant={getConcessionSubcontractingContractStatusBadgeVariant(
                                            contract.status,
                                        )}
                                    >
                                        {t(
                                            getConcessionSubcontractingContractStatusLabel(
                                                contract.status,
                                            ),
                                        )}
                                    </Badge>
                                </div>
                                <div className="flex flex-wrap gap-x-10 gap-y-3">
                                    <NkrFieldValue
                                        label={t(labels.registrationNumber)}
                                        value={
                                            contract.subcontractorRegistrationNumber
                                        }
                                    />
                                    <NkrFieldValue
                                        label={t(labels.effectiveDate)}
                                        value={formatDate(
                                            contract.effectiveDate,
                                        )}
                                    />
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

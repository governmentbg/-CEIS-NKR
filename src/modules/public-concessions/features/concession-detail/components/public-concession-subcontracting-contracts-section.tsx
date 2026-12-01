import type { VariantProps } from "class-variance-authority";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { countries } from "@/building-blocks/domain/nomenclatures";
import { NkrFieldValue } from "@/components/common/nkr-field-value";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { PublicConcessionSubcontractingContractStatus } from "../domain/public-concession-detail-query";
import type { PublicConcessionSubcontractingContract } from "../infrastructure/models/public-concession-detail-read-models";
import { publicSubcontractingContractStatusKeywords } from "./public-concession-detail-labels";
import { PublicConcessionDetailSection } from "./public-concession-detail-section";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

const statusBadgeVariants: Record<
    PublicConcessionSubcontractingContractStatus,
    BadgeVariant
> = {
    [PublicConcessionSubcontractingContractStatus.PendingEffective]:
        "secondary",
    [PublicConcessionSubcontractingContractStatus.Active]: "success",
    [PublicConcessionSubcontractingContractStatus.ActivePendingTermination]:
        "warning",
    [PublicConcessionSubcontractingContractStatus.Fulfilled]: "default",
    [PublicConcessionSubcontractingContractStatus.Expired]: "outline",
    [PublicConcessionSubcontractingContractStatus.Terminated]: "destructive",
};

const labels = str.concessions.publicDetail.subcontractingContracts;

function countryName(
    countryCode: string | null,
    locale: CultureType,
): string | null {
    if (countryCode === null) {
        return null;
    }

    const country = countries.getById(countryCode);
    if (!country) {
        return countryCode;
    }

    return locale === "en" ? country.nameEn : country.name;
}

function yesNo(value: boolean | null, t: Translator): string | null {
    if (value === null) {
        return null;
    }

    return t(value ? labels.yes : labels.no);
}

export function PublicConcessionSubcontractingContractsSection({
    contracts,
    locale,
    t,
}: {
    readonly contracts: readonly PublicConcessionSubcontractingContract[];
    readonly locale: CultureType;
    readonly t: Translator;
}) {
    if (contracts.length === 0) {
        return null;
    }

    return (
        <PublicConcessionDetailSection
            id="subcontracting-contracts"
            title={t(labels.title)}
        >
            <ul className="grid gap-4">
                {contracts.map((contract) => (
                    <li
                        className="grid gap-4 rounded-lg border border-blacks-200 p-4"
                        key={contract.id}
                    >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <h3 className="font-semibold text-blue-900">
                                {contract.subcontractorName}
                            </h3>
                            <Badge
                                variant={statusBadgeVariants[contract.status]}
                            >
                                {t(
                                    publicSubcontractingContractStatusKeywords[
                                        contract.status
                                    ],
                                )}
                            </Badge>
                        </div>
                        <div className="grid gap-x-6 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
                            <NkrFieldValue
                                label={t(labels.contractNumber)}
                                value={contract.contractNumber}
                            />
                            <NkrFieldValue
                                label={t(labels.signedDate)}
                                value={formatDate(contract.signedDate)}
                            />
                            <NkrFieldValue
                                label={t(labels.providedToConcedentDate)}
                                value={formatDate(
                                    contract.providedToConcedentDate,
                                )}
                            />
                            <NkrFieldValue
                                label={t(labels.effectiveDate)}
                                value={formatDate(contract.effectiveDate)}
                            />
                            <NkrFieldValue
                                label={t(labels.term)}
                                value={t(labels.termMonths, {
                                    months: contract.termInMonths,
                                })}
                            />
                            <NkrFieldValue
                                label={t(labels.subcontractorCountry)}
                                value={countryName(
                                    contract.subcontractorCountryCode,
                                    locale,
                                )}
                            />
                            <NkrFieldValue
                                label={t(labels.subcontractorRegister)}
                                value={contract.subcontractorRegister}
                            />
                            <NkrFieldValue
                                label={t(
                                    labels.subcontractorNamedInApplication,
                                )}
                                value={yesNo(
                                    contract.subcontractorNamedInApplication,
                                    t,
                                )}
                            />
                            <div className="md:col-span-2 lg:col-span-3">
                                <NkrFieldValue
                                    label={t(labels.activities)}
                                    value={contract.activities.join("; ")}
                                />
                            </div>
                        </div>
                    </li>
                ))}
            </ul>
        </PublicConcessionDetailSection>
    );
}

import Link from "next/link";

import { formatDate } from "@/building-blocks/application/format";
import {
    type Keyword,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    districts,
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import type { PublicConcessionFilterCriteria } from "../domain/public-concession-register-query";
import {
    concessionKindKeywords,
    concessionSubjectKeywords,
    publicConcessionStatusKeywords,
} from "./public-concession-labels";
import {
    publicConcessionFilterParam,
    publicConcessionFiltersToSearchParams,
} from "./public-concession-register-filters";

// A local counterpart of the pagination component's `buildSearch`: that one
// lives in a client module, which a server component cannot call.
function buildHref(
    searchParams: Readonly<Record<string, string | undefined>>,
    overrides: Record<string, string | undefined>,
): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({
        ...searchParams,
        ...overrides,
    })) {
        if (value !== undefined) {
            params.set(key, value);
        }
    }
    const query = params.toString();

    return query ? `?${query}` : "?";
}

type AppliedFilter = {
    readonly key: string;
    readonly labelKeyword: Keyword;
    readonly value: string;
    /** The parameter this chip clears, and the value it leaves behind. */
    readonly param: string;
    readonly remainingValue?: string;
};

function buildAppliedFilters(
    criteria: PublicConcessionFilterCriteria,
    locale: CultureType,
    t: Translator,
): readonly AppliedFilter[] {
    const applied: AppliedFilter[] = [];
    const labels = str.concessions.publicRegister.appliedFilters;

    const addText = (
        param: string,
        labelKeyword: Keyword,
        value: string | undefined,
    ) => {
        if (value) {
            applied.push({ key: param, labelKeyword, value, param });
        }
    };

    const addDate = (
        param: string,
        labelKeyword: Keyword,
        value: Date | undefined,
    ) => {
        if (value) {
            applied.push({
                key: param,
                labelKeyword,
                value: formatDate(value),
                param,
            });
        }
    };

    // Each selected value of a multi-value criterion gets its own chip that
    // removes only itself, leaving the rest of the comma-separated list intact.
    const addEach = <TValue extends string>(
        param: string,
        labelKeyword: Keyword,
        values: readonly TValue[] | undefined,
        toLabel: (value: TValue) => string,
    ) => {
        for (const value of values ?? []) {
            const remaining = (values ?? []).filter(
                (candidate) => candidate !== value,
            );
            applied.push({
                key: `${param}:${value}`,
                labelKeyword,
                value: toLabel(value),
                param,
                remainingValue: remaining.length
                    ? remaining.join(",")
                    : undefined,
            });
        }
    };

    const nomenclatureLabel =
        (
            lookup: (
                id: string,
            ) => { readonly name: string; readonly nameEn: string } | undefined,
        ) =>
        (id: string) => {
            const item = lookup(id);
            if (!item) {
                return id;
            }

            return locale === "en" ? item.nameEn : item.name;
        };

    addText(
        publicConcessionFilterParam.publicationNumber,
        labels.publicationNumber,
        criteria.publicationNumber,
    );
    addText(
        publicConcessionFilterParam.concessionName,
        labels.concessionName,
        criteria.concessionName,
    );
    addText(
        publicConcessionFilterParam.concedentName,
        labels.concedentName,
        criteria.concedentName,
    );
    addText(
        publicConcessionFilterParam.concessionaireName,
        labels.concessionaireName,
        criteria.concessionaireName,
    );
    addEach(
        publicConcessionFilterParam.concessionKinds,
        labels.concessionKind,
        criteria.concessionKinds,
        (kind) => t(concessionKindKeywords[kind]),
    );
    addEach(
        publicConcessionFilterParam.subjectTypes,
        labels.concessionSubject,
        criteria.subjectTypes,
        (subject) => t(concessionSubjectKeywords[subject]),
    );
    addEach(
        publicConcessionFilterParam.statuses,
        labels.status,
        criteria.statuses,
        (status) => t(publicConcessionStatusKeywords[status]),
    );
    addEach(
        publicConcessionFilterParam.districtIds,
        labels.district,
        criteria.districtIds,
        nomenclatureLabel(districts.getById),
    );
    addEach(
        publicConcessionFilterParam.municipalityIds,
        labels.municipality,
        criteria.municipalityIds,
        nomenclatureLabel(municipalities.getById),
    );
    addEach(
        publicConcessionFilterParam.settlementIds,
        labels.settlement,
        criteria.settlementIds,
        nomenclatureLabel(settlements.getById),
    );

    if (criteria.isAboveEuropeanThreshold !== undefined) {
        applied.push({
            key: publicConcessionFilterParam.threshold,
            labelKeyword: labels.threshold,
            value: t(
                criteria.isAboveEuropeanThreshold
                    ? str.concessions.myConcessions.euThreshold.above
                    : str.concessions.myConcessions.euThreshold.below,
            ),
            param: publicConcessionFilterParam.threshold,
        });
    }

    if (criteria.hasRelatedProcedure !== undefined) {
        applied.push({
            key: publicConcessionFilterParam.relatedProcedure,
            labelKeyword: labels.relatedProcedure,
            value: t(
                criteria.hasRelatedProcedure
                    ? str.concessions.publicRegister.relatedProcedure.with
                    : str.concessions.publicRegister.relatedProcedure.without,
            ),
            param: publicConcessionFilterParam.relatedProcedure,
        });
    }

    addDate(
        publicConcessionFilterParam.openedFrom,
        labels.openedFrom,
        criteria.openedFrom,
    );
    addDate(
        publicConcessionFilterParam.openedTo,
        labels.openedTo,
        criteria.openedTo,
    );
    addDate(
        publicConcessionFilterParam.contractSignedFrom,
        labels.contractSignedFrom,
        criteria.contractSignedFrom,
    );
    addDate(
        publicConcessionFilterParam.contractSignedTo,
        labels.contractSignedTo,
        criteria.contractSignedTo,
    );
    addDate(
        publicConcessionFilterParam.contractStartsFrom,
        labels.contractStartsFrom,
        criteria.contractStartsFrom,
    );
    addDate(
        publicConcessionFilterParam.contractStartsTo,
        labels.contractStartsTo,
        criteria.contractStartsTo,
    );
    addDate(
        publicConcessionFilterParam.terminatedFrom,
        labels.terminatedFrom,
        criteria.terminatedFrom,
    );
    addDate(
        publicConcessionFilterParam.terminatedTo,
        labels.terminatedTo,
        criteria.terminatedTo,
    );

    return applied;
}

export function PublicConcessionsAppliedFilters({
    criteria,
    locale,
    sortSearchParams,
    t,
}: {
    readonly criteria: PublicConcessionFilterCriteria;
    readonly locale: CultureType;
    /** The sort parameters to preserve when a chip removes its filter. */
    readonly sortSearchParams: Readonly<Record<string, string | undefined>>;
    readonly t: Translator;
}) {
    const applied = buildAppliedFilters(criteria, locale, t);
    if (applied.length === 0) {
        return null;
    }

    const currentParams = {
        ...sortSearchParams,
        ...publicConcessionFiltersToSearchParams(criteria),
    };

    return (
        <p className="text-base">
            {t(str.concessions.publicRegister.appliedFilters.prefix)}{" "}
            {applied.map((filter, index) => (
                <span key={filter.key} className="mr-2 inline-block">
                    {t(filter.labelKeyword)}{" "}
                    <Link
                        className="text-blue-500 font-bold underline underline-offset-2"
                        aria-label={t(
                            str.concessions.publicRegister.appliedFilters
                                .removeAriaLabel,
                            { filter: filter.value },
                        )}
                        href={buildHref(currentParams, {
                            [filter.param]: filter.remainingValue,
                            page: undefined,
                        })}
                    >
                        {filter.value}
                    </Link>
                    {index < applied.length - 1 ? "," : null}
                </span>
            ))}
            <br />
            <Link
                className="text-blue-500 font-bold underline underline-offset-2"
                href={buildHref(sortSearchParams, { page: undefined })}
            >
                {t(str.concessions.publicRegister.appliedFilters.clearAll)}
            </Link>
        </p>
    );
}

import Link from "next/link";

import { formatDate } from "@/building-blocks/application/format";
import {
    type Keyword,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import type { PublicProcedureFilterCriteria } from "../domain/public-procedure-register-query";
import {
    concessionKindKeywords,
    concessionSubjectKeywords,
    procedureTypeKeywords,
    publicProcedureBatchStatusKeywords,
    publicProcedureStatusKeywords,
} from "./public-procedure-labels";
import {
    publicProcedureFilterParam,
    publicProcedureFiltersToSearchParams,
} from "./public-procedure-register-filters";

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
    criteria: PublicProcedureFilterCriteria,
    t: Translator,
): readonly AppliedFilter[] {
    const applied: AppliedFilter[] = [];
    const labels = str.procedures.publicRegister.appliedFilters;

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
        valueKeywords: Record<TValue, Keyword>,
    ) => {
        for (const value of values ?? []) {
            const remaining = (values ?? []).filter(
                (candidate) => candidate !== value,
            );
            applied.push({
                key: `${param}:${value}`,
                labelKeyword,
                value: t(valueKeywords[value]),
                param,
                remainingValue: remaining.length
                    ? remaining.join(",")
                    : undefined,
            });
        }
    };

    addText(
        publicProcedureFilterParam.publicationNumber,
        labels.publicationNumber,
        criteria.publicationNumber,
    );
    addText(
        publicProcedureFilterParam.concessionName,
        labels.concessionName,
        criteria.concessionName,
    );
    addText(
        publicProcedureFilterParam.concedentName,
        labels.concedentName,
        criteria.concedentName,
    );
    addEach(
        publicProcedureFilterParam.concessionKinds,
        labels.concessionKind,
        criteria.concessionKinds,
        concessionKindKeywords,
    );
    addEach(
        publicProcedureFilterParam.procedureTypes,
        labels.procedureType,
        criteria.procedureTypes,
        procedureTypeKeywords,
    );
    addEach(
        publicProcedureFilterParam.subjectTypes,
        labels.concessionSubject,
        criteria.subjectTypes,
        concessionSubjectKeywords,
    );
    addEach(
        publicProcedureFilterParam.statuses,
        labels.status,
        criteria.statuses,
        publicProcedureStatusKeywords,
    );

    if (criteria.isAboveEuropeanThreshold !== undefined) {
        applied.push({
            key: publicProcedureFilterParam.threshold,
            labelKeyword: labels.threshold,
            value: t(
                criteria.isAboveEuropeanThreshold
                    ? str.procedures.myProcedures.euThreshold.above
                    : str.procedures.myProcedures.euThreshold.below,
            ),
            param: publicProcedureFilterParam.threshold,
        });
    }

    if (criteria.batchStatus !== undefined) {
        applied.push({
            key: publicProcedureFilterParam.batchStatus,
            labelKeyword: labels.batchStatus,
            value: t(publicProcedureBatchStatusKeywords[criteria.batchStatus]),
            param: publicProcedureFilterParam.batchStatus,
        });
    }

    addDate(
        publicProcedureFilterParam.openedFrom,
        labels.openedFrom,
        criteria.openedFrom,
    );
    addDate(
        publicProcedureFilterParam.openedTo,
        labels.openedTo,
        criteria.openedTo,
    );
    addDate(
        publicProcedureFilterParam.terminatedFrom,
        labels.terminatedFrom,
        criteria.terminatedFrom,
    );
    addDate(
        publicProcedureFilterParam.terminatedTo,
        labels.terminatedTo,
        criteria.terminatedTo,
    );
    addDate(
        publicProcedureFilterParam.finishedFrom,
        labels.finishedFrom,
        criteria.finishedFrom,
    );
    addDate(
        publicProcedureFilterParam.finishedTo,
        labels.finishedTo,
        criteria.finishedTo,
    );
    addDate(
        publicProcedureFilterParam.suspendedFrom,
        labels.suspendedFrom,
        criteria.suspendedFrom,
    );
    addDate(
        publicProcedureFilterParam.suspendedTo,
        labels.suspendedTo,
        criteria.suspendedTo,
    );
    addDate(
        publicProcedureFilterParam.resumedFrom,
        labels.resumedFrom,
        criteria.resumedFrom,
    );
    addDate(
        publicProcedureFilterParam.resumedTo,
        labels.resumedTo,
        criteria.resumedTo,
    );

    if (criteria.hasRelatedConcession !== undefined) {
        applied.push({
            key: publicProcedureFilterParam.relatedConcession,
            labelKeyword: labels.relatedConcession,
            value: t(
                criteria.hasRelatedConcession
                    ? str.procedures.publicRegister.relatedConcession.with
                    : str.procedures.publicRegister.relatedConcession.without,
            ),
            param: publicProcedureFilterParam.relatedConcession,
        });
    }

    return applied;
}

export function PublicProceduresAppliedFilters({
    criteria,
    sortSearchParams,
    t,
}: {
    readonly criteria: PublicProcedureFilterCriteria;
    /** The sort parameters to preserve when a chip removes its filter. */
    readonly sortSearchParams: Readonly<Record<string, string | undefined>>;
    readonly t: Translator;
}) {
    const applied = buildAppliedFilters(criteria, t);
    if (applied.length === 0) {
        return null;
    }

    const currentParams = {
        ...sortSearchParams,
        ...publicProcedureFiltersToSearchParams(criteria),
    };

    return (
        <p className="text-base">
            {t(str.procedures.publicRegister.appliedFilters.prefix)}{" "}
            {applied.map((filter, index) => (
                <span key={filter.key} className="mr-2 inline-block">
                    {t(filter.labelKeyword)}{" "}
                    <Link
                        className="text-blue-500 font-bold underline underline-offset-2"
                        aria-label={t(
                            str.procedures.publicRegister.appliedFilters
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
                {t(str.procedures.publicRegister.appliedFilters.clearAll)}
            </Link>
        </p>
    );
}

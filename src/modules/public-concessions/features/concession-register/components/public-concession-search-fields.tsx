"use client";

import { useMemo } from "react";

import {
    type Keyword,
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    districts,
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { StringType } from "@/building-blocks/domain/string-type";
import type {
    ConcessionKind as ConcessionKindMirror,
    ConcessionSubjectType as ConcessionSubjectTypeMirror,
    PublicConcessionStatus as PublicConcessionStatusMirror,
} from "@/components/common/register-filter-enums";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrMultiCombobox } from "@/components/forms/nkr-multi-combobox";
import { NkrSelect } from "@/components/forms/nkr-select";
import {
    ConcessionKind,
    concessionKinds,
    type PublicConcessionSortColumn,
    PublicConcessionStatus,
    PublicConcessionSubjectType,
    publicConcessionStatuses,
    publicConcessionSubjectTypes,
} from "../domain/public-concession-register-query";

// The subscriptions module's "new concessions" filter form mirrors these
// enums into src/components/common (it cannot import this module directly).
// This tripwire fails the build the moment either side adds a value the
// other doesn't have, instead of letting the mirror silently drift.
type Assert<TParity extends true> = TParity;
type AssertConcessionKindMirrorMatches = Assert<
    ConcessionKind extends ConcessionKindMirror ? true : false
> &
    Assert<ConcessionKindMirror extends ConcessionKind ? true : false>;
type AssertSubjectTypeMirrorMatches = Assert<
    PublicConcessionSubjectType extends ConcessionSubjectTypeMirror
        ? true
        : false
> &
    Assert<
        ConcessionSubjectTypeMirror extends PublicConcessionSubjectType
            ? true
            : false
    >;
type AssertStatusMirrorMatches = Assert<
    PublicConcessionStatus extends PublicConcessionStatusMirror ? true : false
> &
    Assert<
        PublicConcessionStatusMirror extends PublicConcessionStatus
            ? true
            : false
    >;
export type RegisterFilterEnumsMatch = AssertConcessionKindMirrorMatches &
    AssertSubjectTypeMirrorMatches &
    AssertStatusMirrorMatches;

import {
    publicConcessionMinSearchLength,
    publicConcessionSortableColumns,
    relatedProcedureFilterValue,
    thresholdFilterValue,
} from "./public-concession-register-filters";
import {
    findShortTextCriteria,
    type PublicConcessionSearchDraft,
} from "./public-concession-search-params";

const anyValue = "";

// The register's enum labels for its client surfaces. They duplicate
// public-concession-labels.ts by necessity, not by oversight: that module serves
// the server components and resolves `str` through a barrel that reaches
// `next/headers`, which a client component cannot import.
const concessionKindKeywords: Record<ConcessionKind, Keyword> = {
    [ConcessionKind.State]:
        str.concessions.publicRegister.concessionKinds.state,
    [ConcessionKind.Municipal]:
        str.concessions.publicRegister.concessionKinds.municipal,
    [ConcessionKind.Joint]:
        str.concessions.publicRegister.concessionKinds.joint,
};

const concessionSubjectKeywords: Record<PublicConcessionSubjectType, Keyword> =
    {
        [PublicConcessionSubjectType.Construction]:
            str.concessions.subjectType.construction,
        [PublicConcessionSubjectType.Services]:
            str.concessions.subjectType.services,
        [PublicConcessionSubjectType.Use]: str.concessions.subjectType.use,
        [PublicConcessionSubjectType.MineralWater]:
            str.concessions.subjectType.mineralWater,
        [PublicConcessionSubjectType.SeaBeach]:
            str.concessions.subjectType.seaBeach,
        [PublicConcessionSubjectType.UndergroundResources]:
            str.concessions.subjectType.undergroundResources,
        [PublicConcessionSubjectType.NaturalResources]:
            str.concessions.subjectType.naturalResources,
        [PublicConcessionSubjectType.LegacyUseZk2018]:
            str.common.migratedRecord.legacySubjectTypes.useZk2018,
        [PublicConcessionSubjectType.LegacyConstructionZk2006]:
            str.common.migratedRecord.legacySubjectTypes.constructionZk2006,
        [PublicConcessionSubjectType.LegacyServicesZk2006]:
            str.common.migratedRecord.legacySubjectTypes.servicesZk2006,
        [PublicConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]:
            str.common.migratedRecord.legacySubjectTypes
                .specialUseStatePropertyZk1995,
        [PublicConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]:
            str.common.migratedRecord.legacySubjectTypes
                .specialUseMunicipalPropertyZos,
    };

const statusKeywords: Record<PublicConcessionStatus, Keyword> = {
    [PublicConcessionStatus.Open]: str.concessions.status.open,
    [PublicConcessionStatus.Terminated]: str.concessions.status.terminated,
};

const sortColumnKeywords: Record<PublicConcessionSortColumn, Keyword> = {
    openedAt: str.concessions.publicRegister.filters.sortByOpenedAt,
    publicationNumber:
        str.concessions.publicRegister.filters.sortByPublicationNumber,
    concessionName: str.concessions.publicRegister.filters.sortByConcessionName,
    status: str.concessions.publicRegister.filters.sortByStatus,
};

function toOptions<TValue extends string>(
    values: readonly TValue[],
    keywords: Record<TValue, Keyword>,
    t: (keyword: Keyword) => string,
) {
    return values.map((value) => ({ value, label: t(keywords[value]) }));
}

function toNomenclatureOptions(
    items: readonly {
        readonly id: string;
        readonly name: string;
        readonly nameEn: string;
    }[],
    locale: CultureType,
) {
    return items
        .map((item) => ({
            value: item.id,
            label: locale === "en" ? item.nameEn : item.name,
        }))
        .sort((left, right) => left.label.localeCompare(right.label));
}

/**
 * Every criterion the public register can be searched by, laid out as a
 * two-column grid. Shared by the register's own search dialog and the landing
 * page panel so a criterion is worded, ordered and validated identically
 * wherever it is offered.
 *
 * The two surfaces differ only in what they additionally show: the dialog adds
 * the contract periods and the sort selectors, which have no place on a landing
 * page that always opens the register at its default order.
 */
export function PublicConcessionSearchFields({
    draft,
    onChangeAction,
    showContractPeriods = false,
    showSorting = false,
}: {
    readonly draft: PublicConcessionSearchDraft;
    readonly onChangeAction: (
        patch: Partial<PublicConcessionSearchDraft>,
    ) => void;
    readonly showContractPeriods?: boolean;
    readonly showSorting?: boolean;
}) {
    const t = useTranslator();
    const locale = useLocale();
    const labels = str.concessions.publicRegister.filters;
    // The "all" option a single-select falls back to, not a placeholder.
    const anyPlaceholder = t(labels.anyPlaceholder);
    const multiSelectNoResults = t(labels.multiSelectNoResults);
    // A shorter term is dropped at parse time and a longer one is truncated, so
    // both limits are stated on the field rather than left to surprise the user.
    const minSearchLengthHint = t(labels.minSearchLengthHint, {
        min: publicConcessionMinSearchLength,
    });
    // The hint doubles as the error: a term below the minimum marks its own
    // field invalid, which is what the submit button is disabled on.
    const shortCriteria = new Set(findShortTextCriteria(draft));

    const districtOptions = useMemo(
        () => toNomenclatureOptions(districts.all, locale),
        [locale],
    );

    // Narrowing the lower levels to the chosen parent keeps the lists usable —
    // there are nearly 5000 settlements — and mirrors how the register expands a
    // district criterion into the municipalities it contains.
    const municipalityOptions = useMemo(() => {
        const scoped = draft.districtIds.length
            ? draft.districtIds.flatMap((districtId) =>
                  municipalities.getByDistrictId(districtId),
              )
            : municipalities.all;

        return toNomenclatureOptions(scoped, locale);
    }, [draft.districtIds, locale]);

    const settlementOptions = useMemo(() => {
        const scoped = draft.municipalityIds.length
            ? draft.municipalityIds.flatMap((municipalityId) =>
                  settlements.getByMunicipalityId(municipalityId),
              )
            : settlements.all;

        return toNomenclatureOptions(scoped, locale);
    }, [draft.municipalityIds, locale]);

    // A narrowed list must not keep a selection it no longer offers, or the
    // search would apply a criterion the user can no longer see.
    function retainSettlements(municipalityIds: readonly string[]) {
        if (!municipalityIds.length) {
            return draft.settlementIds;
        }

        const allowed = new Set(
            municipalityIds.flatMap((municipalityId) =>
                settlements
                    .getByMunicipalityId(municipalityId)
                    .map((settlement) => settlement.id),
            ),
        );

        return draft.settlementIds.filter((id) => allowed.has(id));
    }

    function handleDistrictsChange(values: string[]) {
        const allowed = new Set(
            values.flatMap((districtId) =>
                municipalities
                    .getByDistrictId(districtId)
                    .map((municipality) => municipality.id),
            ),
        );
        const municipalityIds = values.length
            ? draft.municipalityIds.filter((id) => allowed.has(id))
            : draft.municipalityIds;

        onChangeAction({
            districtIds: values,
            municipalityIds,
            settlementIds: retainSettlements(municipalityIds),
        });
    }

    return (
        <>
            <NkrTextInput
                description={minSearchLengthHint}
                invalid={shortCriteria.has("publicationNumber")}
                label={t(labels.publicationNumber)}
                maxLength={StringType.Text50}
                onChange={(event) =>
                    onChangeAction({ publicationNumber: event.target.value })
                }
                value={draft.publicationNumber}
            />
            <NkrTextInput
                description={minSearchLengthHint}
                invalid={shortCriteria.has("concessionName")}
                label={t(labels.concessionName)}
                maxLength={StringType.Text50}
                onChange={(event) =>
                    onChangeAction({ concessionName: event.target.value })
                }
                value={draft.concessionName}
            />
            <NkrTextInput
                description={minSearchLengthHint}
                invalid={shortCriteria.has("concedentName")}
                label={t(labels.concedentName)}
                maxLength={StringType.Text50}
                onChange={(event) =>
                    onChangeAction({ concedentName: event.target.value })
                }
                value={draft.concedentName}
            />
            <NkrTextInput
                description={minSearchLengthHint}
                invalid={shortCriteria.has("concessionaireName")}
                label={t(labels.concessionaireName)}
                maxLength={StringType.Text50}
                onChange={(event) =>
                    onChangeAction({ concessionaireName: event.target.value })
                }
                value={draft.concessionaireName}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.status)}
                onValuesChange={(values) =>
                    onChangeAction({ statuses: values })
                }
                options={toOptions(publicConcessionStatuses, statusKeywords, t)}
                values={[...draft.statuses]}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.concessionKind)}
                onValuesChange={(values) =>
                    onChangeAction({ concessionKinds: values })
                }
                options={toOptions(concessionKinds, concessionKindKeywords, t)}
                values={[...draft.concessionKinds]}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.concessionSubject)}
                onValuesChange={(values) =>
                    onChangeAction({ subjectTypes: values })
                }
                options={toOptions(
                    publicConcessionSubjectTypes,
                    concessionSubjectKeywords,
                    t,
                )}
                values={[...draft.subjectTypes]}
            />
            <NkrSelect
                label={t(labels.threshold)}
                onValueChange={(value) =>
                    onChangeAction({ threshold: value ?? anyValue })
                }
                options={[
                    { value: anyValue, label: anyPlaceholder },
                    {
                        value: thresholdFilterValue.below,
                        label: t(
                            str.concessions.myConcessions.euThreshold.below,
                        ),
                    },
                    {
                        value: thresholdFilterValue.above,
                        label: t(
                            str.concessions.myConcessions.euThreshold.above,
                        ),
                    },
                ]}
                value={draft.threshold}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.district)}
                onValuesChange={handleDistrictsChange}
                options={districtOptions}
                values={[...draft.districtIds]}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.municipality)}
                onValuesChange={(values) =>
                    onChangeAction({
                        municipalityIds: values,
                        settlementIds: retainSettlements(values),
                    })
                }
                options={municipalityOptions}
                values={[...draft.municipalityIds]}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.settlement)}
                onValuesChange={(values) =>
                    onChangeAction({ settlementIds: values })
                }
                options={settlementOptions}
                values={[...draft.settlementIds]}
            />
            <NkrSelect
                label={t(labels.relatedProcedure)}
                onValueChange={(value) =>
                    onChangeAction({ relatedProcedure: value ?? anyValue })
                }
                options={[
                    { value: anyValue, label: anyPlaceholder },
                    {
                        value: relatedProcedureFilterValue.with,
                        label: t(
                            str.concessions.publicRegister.relatedProcedure
                                .with,
                        ),
                    },
                    {
                        value: relatedProcedureFilterValue.without,
                        label: t(
                            str.concessions.publicRegister.relatedProcedure
                                .without,
                        ),
                    },
                ]}
                value={draft.relatedProcedure}
            />
            <NkrDatePicker
                maxDate={draft.openedTo}
                label={labels.openedFrom}
                onValueChange={(date) =>
                    onChangeAction({ openedFrom: date ?? null })
                }
                value={draft.openedFrom}
            />
            <NkrDatePicker
                minDate={draft.openedFrom}
                label={labels.openedTo}
                onValueChange={(date) =>
                    onChangeAction({ openedTo: date ?? null })
                }
                value={draft.openedTo}
            />
            {showContractPeriods && (
                <>
                    <NkrDatePicker
                        maxDate={draft.contractSignedTo}
                        label={labels.contractSignedFrom}
                        onValueChange={(date) =>
                            onChangeAction({ contractSignedFrom: date ?? null })
                        }
                        value={draft.contractSignedFrom}
                    />
                    <NkrDatePicker
                        minDate={draft.contractSignedFrom}
                        label={labels.contractSignedTo}
                        onValueChange={(date) =>
                            onChangeAction({ contractSignedTo: date ?? null })
                        }
                        value={draft.contractSignedTo}
                    />
                    <NkrDatePicker
                        maxDate={draft.contractStartsTo}
                        label={labels.contractStartsFrom}
                        onValueChange={(date) =>
                            onChangeAction({ contractStartsFrom: date ?? null })
                        }
                        value={draft.contractStartsFrom}
                    />
                    <NkrDatePicker
                        minDate={draft.contractStartsFrom}
                        label={labels.contractStartsTo}
                        onValueChange={(date) =>
                            onChangeAction({ contractStartsTo: date ?? null })
                        }
                        value={draft.contractStartsTo}
                    />
                    <NkrDatePicker
                        maxDate={draft.terminatedTo}
                        label={labels.terminatedFrom}
                        onValueChange={(date) =>
                            onChangeAction({ terminatedFrom: date ?? null })
                        }
                        value={draft.terminatedFrom}
                    />
                    <NkrDatePicker
                        minDate={draft.terminatedFrom}
                        label={labels.terminatedTo}
                        onValueChange={(date) =>
                            onChangeAction({ terminatedTo: date ?? null })
                        }
                        value={draft.terminatedTo}
                    />
                </>
            )}
            {showSorting && (
                <>
                    <NkrSelect
                        label={t(labels.sortBy)}
                        onValueChange={(value) =>
                            onChangeAction({ sortBy: value ?? anyValue })
                        }
                        options={[
                            { value: anyValue, label: anyPlaceholder },
                            ...toOptions(
                                publicConcessionSortableColumns,
                                sortColumnKeywords,
                                t,
                            ),
                        ]}
                        value={draft.sortBy}
                    />
                    <NkrSelect
                        label={t(labels.sortDirection)}
                        onValueChange={(value) =>
                            onChangeAction({
                                sortDirection:
                                    value === "desc" ? "desc" : "asc",
                            })
                        }
                        options={[
                            { value: "asc", label: t(labels.sortAscending) },
                            { value: "desc", label: t(labels.sortDescending) },
                        ]}
                        value={draft.sortDirection}
                    />
                </>
            )}
        </>
    );
}

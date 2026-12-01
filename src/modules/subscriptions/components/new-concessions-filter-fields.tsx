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
import {
    ConcessionKind,
    ConcessionSubjectType,
    concessionKinds,
    currentConcessionSubjectTypes,
} from "@/components/common/register-filter-enums";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrMultiCombobox } from "@/components/forms/nkr-multi-combobox";
import { NkrSelect } from "@/components/forms/nkr-select";
import type { NewConcessionsFilterInput } from "../domain/new-concessions-filter";

const anyValue = "";
const noIds: readonly string[] = [];
const thresholdOption = { above: "above", below: "below" } as const;
const relatedProcedureOption = { with: "with", without: "without" } as const;

export const concessionKindKeywords: Record<ConcessionKind, Keyword> = {
    [ConcessionKind.State]:
        str.concessions.publicRegister.concessionKinds.state,
    [ConcessionKind.Municipal]:
        str.concessions.publicRegister.concessionKinds.municipal,
    [ConcessionKind.Joint]:
        str.concessions.publicRegister.concessionKinds.joint,
};

export const concessionSubjectKeywords: Record<ConcessionSubjectType, Keyword> =
    {
        [ConcessionSubjectType.Construction]:
            str.concessions.subjectType.construction,
        [ConcessionSubjectType.Services]: str.concessions.subjectType.services,
        [ConcessionSubjectType.Use]: str.concessions.subjectType.use,
        [ConcessionSubjectType.MineralWater]:
            str.concessions.subjectType.mineralWater,
        [ConcessionSubjectType.SeaBeach]: str.concessions.subjectType.seaBeach,
        [ConcessionSubjectType.UndergroundResources]:
            str.concessions.subjectType.undergroundResources,
        [ConcessionSubjectType.NaturalResources]:
            str.concessions.subjectType.naturalResources,
        [ConcessionSubjectType.LegacyUseZk2018]:
            str.common.migratedRecord.legacySubjectTypes.useZk2018,
        [ConcessionSubjectType.LegacyConstructionZk2006]:
            str.common.migratedRecord.legacySubjectTypes.constructionZk2006,
        [ConcessionSubjectType.LegacyServicesZk2006]:
            str.common.migratedRecord.legacySubjectTypes.servicesZk2006,
        [ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]:
            str.common.migratedRecord.legacySubjectTypes
                .specialUseStatePropertyZk1995,
        [ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]:
            str.common.migratedRecord.legacySubjectTypes
                .specialUseMunicipalPropertyZos,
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

function toThresholdValue(
    isAboveEuropeanThreshold: boolean | undefined,
): string {
    if (isAboveEuropeanThreshold === undefined) {
        return anyValue;
    }

    return isAboveEuropeanThreshold
        ? thresholdOption.above
        : thresholdOption.below;
}

function toRelatedProcedureValue(hasRelatedProcedure: boolean | undefined) {
    if (hasRelatedProcedure === undefined) {
        return anyValue;
    }

    return hasRelatedProcedure
        ? relatedProcedureOption.with
        : relatedProcedureOption.without;
}

function fromThresholdValue(value: string | null): boolean | undefined {
    if (value === thresholdOption.above) {
        return true;
    }

    return value === thresholdOption.below ? false : undefined;
}

function fromRelatedProcedureValue(value: string | null): boolean | undefined {
    if (value === relatedProcedureOption.with) {
        return true;
    }

    return value === relatedProcedureOption.without ? false : undefined;
}

/**
 * Every criterion a "new concessions" subscription can match on, mirroring
 * the public register's own search fields (`PublicConcessionSearchFields`)
 * minus the date ranges and sorting, which a rolling subscription has no use
 * for.
 */
export function NewConcessionsFilterFields({
    value,
    onChangeAction,
}: {
    readonly value: NewConcessionsFilterInput;
    readonly onChangeAction: (
        patch: Partial<NewConcessionsFilterInput>,
    ) => void;
}) {
    const t = useTranslator();
    const locale = useLocale();
    const labels = str.concessions.publicRegister.filters;
    const anyPlaceholder = t(labels.anyPlaceholder);
    const multiSelectNoResults = t(labels.multiSelectNoResults);

    const districtIds = value.districtIds ?? noIds;
    const municipalityIds = value.municipalityIds ?? noIds;
    const settlementIds = value.settlementIds ?? noIds;

    const districtOptions = useMemo(
        () => toNomenclatureOptions(districts.all, locale),
        [locale],
    );

    const municipalityOptions = useMemo(() => {
        const scoped = districtIds.length
            ? districtIds.flatMap((districtId) =>
                  municipalities.getByDistrictId(districtId),
              )
            : municipalities.all;

        return toNomenclatureOptions(scoped, locale);
    }, [districtIds, locale]);

    const settlementOptions = useMemo(() => {
        const scoped = municipalityIds.length
            ? municipalityIds.flatMap((municipalityId) =>
                  settlements.getByMunicipalityId(municipalityId),
              )
            : settlements.all;

        return toNomenclatureOptions(scoped, locale);
    }, [municipalityIds, locale]);

    function retainSettlements(
        nextMunicipalityIds: readonly string[],
    ): readonly string[] {
        if (!nextMunicipalityIds.length) {
            return settlementIds;
        }

        const allowed = new Set(
            nextMunicipalityIds.flatMap((municipalityId) =>
                settlements
                    .getByMunicipalityId(municipalityId)
                    .map((settlement) => settlement.id),
            ),
        );

        return settlementIds.filter((id) => allowed.has(id));
    }

    function handleDistrictsChange(values: string[]) {
        const allowed = new Set(
            values.flatMap((districtId) =>
                municipalities
                    .getByDistrictId(districtId)
                    .map((municipality) => municipality.id),
            ),
        );
        const nextMunicipalityIds = values.length
            ? municipalityIds.filter((id) => allowed.has(id))
            : municipalityIds;

        onChangeAction({
            districtIds: values,
            municipalityIds: nextMunicipalityIds,
            settlementIds: retainSettlements(nextMunicipalityIds),
        });
    }

    return (
        <>
            <NkrTextInput
                label={t(labels.concessionName)}
                maxLength={StringType.Text50}
                onChange={(event) =>
                    onChangeAction({ concessionName: event.target.value })
                }
                value={value.concessionName ?? ""}
            />
            <NkrTextInput
                label={t(labels.concedentName)}
                maxLength={StringType.Text50}
                onChange={(event) =>
                    onChangeAction({ concedentName: event.target.value })
                }
                value={value.concedentName ?? ""}
            />
            <NkrTextInput
                label={t(labels.concessionaireName)}
                maxLength={StringType.Text50}
                onChange={(event) =>
                    onChangeAction({ concessionaireName: event.target.value })
                }
                value={value.concessionaireName ?? ""}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.concessionKind)}
                onValuesChange={(values) =>
                    onChangeAction({ concessionKinds: values })
                }
                options={toOptions(concessionKinds, concessionKindKeywords, t)}
                values={[...(value.concessionKinds ?? [])]}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.concessionSubject)}
                onValuesChange={(values) =>
                    onChangeAction({ subjectTypes: values })
                }
                options={toOptions(
                    currentConcessionSubjectTypes,
                    concessionSubjectKeywords,
                    t,
                )}
                values={[...(value.subjectTypes ?? [])]}
            />
            <NkrSelect
                label={t(labels.threshold)}
                onValueChange={(nextValue) =>
                    onChangeAction({
                        isAboveEuropeanThreshold: fromThresholdValue(nextValue),
                    })
                }
                options={[
                    { value: anyValue, label: anyPlaceholder },
                    {
                        value: thresholdOption.below,
                        label: t(
                            str.concessions.myConcessions.euThreshold.below,
                        ),
                    },
                    {
                        value: thresholdOption.above,
                        label: t(
                            str.concessions.myConcessions.euThreshold.above,
                        ),
                    },
                ]}
                value={toThresholdValue(value.isAboveEuropeanThreshold)}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.district)}
                onValuesChange={handleDistrictsChange}
                options={districtOptions}
                values={[...districtIds]}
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
                values={[...municipalityIds]}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.settlement)}
                onValuesChange={(values) =>
                    onChangeAction({ settlementIds: values })
                }
                options={settlementOptions}
                values={[...settlementIds]}
            />
            <NkrSelect
                label={t(labels.relatedProcedure)}
                onValueChange={(nextValue) =>
                    onChangeAction({
                        hasRelatedProcedure:
                            fromRelatedProcedureValue(nextValue),
                    })
                }
                options={[
                    { value: anyValue, label: anyPlaceholder },
                    {
                        value: relatedProcedureOption.with,
                        label: t(
                            str.concessions.publicRegister.relatedProcedure
                                .with,
                        ),
                    },
                    {
                        value: relatedProcedureOption.without,
                        label: t(
                            str.concessions.publicRegister.relatedProcedure
                                .without,
                        ),
                    },
                ]}
                value={toRelatedProcedureValue(value.hasRelatedProcedure)}
            />
        </>
    );
}

"use client";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { StringType } from "@/building-blocks/domain/string-type";
import {
    ConcessionKind,
    concessionKinds,
    currentProcedureSubjectTypes,
    ProcedureSubjectType,
    PublicProcedureType,
    publicProcedureTypes,
} from "@/components/common/register-filter-enums";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrMultiCombobox } from "@/components/forms/nkr-multi-combobox";
import { NkrSelect } from "@/components/forms/nkr-select";
import type { NewProceduresFilterInput } from "../domain/new-procedures-filter";

const anyValue = "";
const thresholdOption = { above: "above", below: "below" } as const;

export const concessionKindKeywords: Record<ConcessionKind, Keyword> = {
    [ConcessionKind.State]: str.procedures.publicRegister.concessionKinds.state,
    [ConcessionKind.Municipal]:
        str.procedures.publicRegister.concessionKinds.municipal,
    [ConcessionKind.Joint]: str.procedures.publicRegister.concessionKinds.joint,
};

export const procedureTypeKeywords: Record<PublicProcedureType, Keyword> = {
    [PublicProcedureType.Open]: str.procedures.basicData.procedureTypes.open,
    [PublicProcedureType.CompetitiveNegotiation]:
        str.procedures.basicData.procedureTypes.competitiveNegotiation,
    [PublicProcedureType.CompetitiveDialogue]:
        str.procedures.basicData.procedureTypes.competitiveDialogue,
    [PublicProcedureType.SocialSpecific]:
        str.procedures.basicData.procedureTypes.socialSpecific,
};

export const subjectTypeKeywords: Record<ProcedureSubjectType, Keyword> = {
    [ProcedureSubjectType.Construction]:
        str.procedures.basicData.subjectSection.construction,
    [ProcedureSubjectType.Services]:
        str.procedures.basicData.subjectSection.services,
    [ProcedureSubjectType.LegacyUseZk2018]:
        str.common.migratedRecord.legacySubjectTypes.useZk2018,
    [ProcedureSubjectType.LegacyConstructionZk2006]:
        str.common.migratedRecord.legacySubjectTypes.constructionZk2006,
    [ProcedureSubjectType.LegacyServicesZk2006]:
        str.common.migratedRecord.legacySubjectTypes.servicesZk2006,
    [ProcedureSubjectType.LegacySpecialUseStatePropertyZk1995]:
        str.common.migratedRecord.legacySubjectTypes
            .specialUseStatePropertyZk1995,
    [ProcedureSubjectType.LegacySpecialUseMunicipalPropertyZos]:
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

function fromThresholdValue(value: string | null): boolean | undefined {
    if (value === thresholdOption.above) {
        return true;
    }

    return value === thresholdOption.below ? false : undefined;
}

/**
 * Every criterion a "new procedures" subscription can match on, mirroring the
 * public register's own search fields (`PublicProcedureSearchFields`) minus
 * the date range and sorting, which a rolling subscription has no use for.
 */
export function NewProceduresFilterFields({
    value,
    onChangeAction,
}: {
    readonly value: NewProceduresFilterInput;
    readonly onChangeAction: (patch: Partial<NewProceduresFilterInput>) => void;
}) {
    const t = useTranslator();
    const labels = str.procedures.publicRegister.filters;
    const anyPlaceholder = t(labels.anyPlaceholder);
    const multiSelectNoResults = t(labels.multiSelectNoResults);

    return (
        <>
            <NkrTextInput
                label={t(labels.concedentName)}
                maxLength={StringType.Text50}
                onChange={(event) =>
                    onChangeAction({ concedentName: event.target.value })
                }
                value={value.concedentName ?? ""}
            />
            <NkrTextInput
                label={t(labels.concessionName)}
                maxLength={StringType.Text50}
                onChange={(event) =>
                    onChangeAction({ concessionName: event.target.value })
                }
                value={value.concessionName ?? ""}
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
                label={t(labels.procedureType)}
                onValuesChange={(values) =>
                    onChangeAction({ procedureTypes: values })
                }
                options={toOptions(
                    publicProcedureTypes,
                    procedureTypeKeywords,
                    t,
                )}
                values={[...(value.procedureTypes ?? [])]}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.concessionSubject)}
                onValuesChange={(values) =>
                    onChangeAction({ subjectTypes: values })
                }
                options={toOptions(
                    currentProcedureSubjectTypes,
                    subjectTypeKeywords,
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
                        label: t(str.procedures.myProcedures.euThreshold.below),
                    },
                    {
                        value: thresholdOption.above,
                        label: t(str.procedures.myProcedures.euThreshold.above),
                    },
                ]}
                value={toThresholdValue(value.isAboveEuropeanThreshold)}
            />
        </>
    );
}

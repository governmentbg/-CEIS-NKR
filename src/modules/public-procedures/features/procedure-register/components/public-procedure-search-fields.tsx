"use client";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { StringType } from "@/building-blocks/domain/string-type";
import type {
    ConcessionKind as ConcessionKindMirror,
    ProcedureSubjectType as ProcedureSubjectTypeMirror,
    PublicProcedureBatchStatus as PublicProcedureBatchStatusMirror,
    PublicProcedureStatus as PublicProcedureStatusMirror,
    PublicProcedureType as PublicProcedureTypeMirror,
} from "@/components/common/register-filter-enums";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrMultiCombobox } from "@/components/forms/nkr-multi-combobox";
import { NkrSelect } from "@/components/forms/nkr-select";
import {
    ConcessionKind,
    concessionKinds,
    PublicConcessionSubjectType,
    type PublicProcedureBatchStatus,
    type PublicProcedureSortColumn,
    PublicProcedureStatus,
    PublicProcedureType,
    publicConcessionSubjectTypes,
    publicProcedureStatuses,
    publicProcedureTypes,
} from "../domain/public-procedure-register-query";

// The subscriptions module's "new procedures" filter form mirrors these
// enums into src/components/common (it cannot import this module directly).
// This tripwire fails the build the moment either side adds a value the
// other doesn't have, instead of letting the mirror silently drift.
type Assert<TParity extends true> = TParity;
type AssertConcessionKindMirrorMatches = Assert<
    ConcessionKind extends ConcessionKindMirror ? true : false
> &
    Assert<ConcessionKindMirror extends ConcessionKind ? true : false>;
type AssertProcedureTypeMirrorMatches = Assert<
    PublicProcedureType extends PublicProcedureTypeMirror ? true : false
> &
    Assert<
        PublicProcedureTypeMirror extends PublicProcedureType ? true : false
    >;
type AssertProcedureStatusMirrorMatches = Assert<
    PublicProcedureStatus extends PublicProcedureStatusMirror ? true : false
> &
    Assert<
        PublicProcedureStatusMirror extends PublicProcedureStatus ? true : false
    >;
type AssertSubjectTypeMirrorMatches = Assert<
    PublicConcessionSubjectType extends ProcedureSubjectTypeMirror
        ? true
        : false
> &
    Assert<
        ProcedureSubjectTypeMirror extends PublicConcessionSubjectType
            ? true
            : false
    >;
type AssertBatchStatusMirrorMatches = Assert<
    PublicProcedureBatchStatus extends PublicProcedureBatchStatusMirror
        ? true
        : false
> &
    Assert<
        PublicProcedureBatchStatusMirror extends PublicProcedureBatchStatus
            ? true
            : false
    >;
export type RegisterFilterEnumsMatch = AssertConcessionKindMirrorMatches &
    AssertProcedureTypeMirrorMatches &
    AssertProcedureStatusMirrorMatches &
    AssertSubjectTypeMirrorMatches &
    AssertBatchStatusMirrorMatches;

import {
    batchStatusFilterValue,
    publicProcedureMinSearchLength,
    publicProcedureSortableColumns,
    relatedConcessionFilterValue,
    thresholdFilterValue,
} from "./public-procedure-register-filters";
import {
    findShortTextCriteria,
    type PublicProcedureSearchDraft,
} from "./public-procedure-search-params";

const anyValue = "";

// The register's enum labels for its client surfaces. They duplicate
// public-procedure-labels.ts by necessity, not by oversight: that module serves
// the server components and resolves `str` through a barrel that reaches
// `next/headers`, which a client component cannot import.
const concessionKindKeywords: Record<ConcessionKind, Keyword> = {
    [ConcessionKind.State]: str.procedures.publicRegister.concessionKinds.state,
    [ConcessionKind.Municipal]:
        str.procedures.publicRegister.concessionKinds.municipal,
    [ConcessionKind.Joint]: str.procedures.publicRegister.concessionKinds.joint,
};

const procedureTypeKeywords: Record<PublicProcedureType, Keyword> = {
    [PublicProcedureType.Open]: str.procedures.basicData.procedureTypes.open,
    [PublicProcedureType.CompetitiveNegotiation]:
        str.procedures.basicData.procedureTypes.competitiveNegotiation,
    [PublicProcedureType.CompetitiveDialogue]:
        str.procedures.basicData.procedureTypes.competitiveDialogue,
    [PublicProcedureType.SocialSpecific]:
        str.procedures.basicData.procedureTypes.socialSpecific,
};

const concessionSubjectKeywords: Record<PublicConcessionSubjectType, Keyword> =
    {
        [PublicConcessionSubjectType.Construction]:
            str.procedures.basicData.subjectSection.construction,
        [PublicConcessionSubjectType.Services]:
            str.procedures.basicData.subjectSection.services,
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

const statusKeywords: Record<PublicProcedureStatus, Keyword> = {
    [PublicProcedureStatus.Open]: str.procedures.myProcedures.statuses.open,
    [PublicProcedureStatus.Suspended]:
        str.procedures.myProcedures.statuses.suspended,
    [PublicProcedureStatus.Completed]:
        str.procedures.myProcedures.statuses.completed,
    [PublicProcedureStatus.Terminated]:
        str.procedures.myProcedures.statuses.terminated,
};

const sortColumnKeywords: Record<PublicProcedureSortColumn, Keyword> = {
    noticePublishedAt: str.procedures.publicRegister.filters.sortByPublishedAt,
    publicationNumber:
        str.procedures.publicRegister.filters.sortByPublicationNumber,
    concessionName: str.procedures.publicRegister.filters.sortByConcessionName,
    status: str.procedures.publicRegister.filters.sortByStatus,
};

function toOptions<TValue extends string>(
    values: readonly TValue[],
    keywords: Record<TValue, Keyword>,
    t: (keyword: Keyword) => string,
) {
    return values.map((value) => ({ value, label: t(keywords[value]) }));
}

/**
 * Every criterion the public register can be searched by, laid out as a
 * two-column grid. Shared by the register's own search dialog and the landing
 * page panel so a criterion is worded, ordered and validated identically
 * wherever it is offered.
 *
 * The two surfaces differ only in what they additionally show: the dialog adds
 * the lifecycle periods and the sort selectors, which have no place on a landing
 * page that always opens the register at its default order.
 */
export function PublicProcedureSearchFields({
    draft,
    onChangeAction,
    showLifecyclePeriods = false,
    showSorting = false,
}: {
    readonly draft: PublicProcedureSearchDraft;
    readonly onChangeAction: (
        patch: Partial<PublicProcedureSearchDraft>,
    ) => void;
    readonly showLifecyclePeriods?: boolean;
    readonly showSorting?: boolean;
}) {
    const t = useTranslator();
    const labels = str.procedures.publicRegister.filters;
    // The "all" option a single-select falls back to, not a placeholder.
    const anyPlaceholder = t(labels.anyPlaceholder);
    const multiSelectNoResults = t(labels.multiSelectNoResults);
    // A shorter term is dropped at parse time and a longer one is truncated, so
    // both limits are stated on the field rather than left to surprise the user.
    const minSearchLengthHint = t(labels.minSearchLengthHint, {
        min: publicProcedureMinSearchLength,
    });
    // The hint doubles as the error: a term below the minimum marks its own
    // field invalid, which is what the submit button is disabled on.
    const shortCriteria = new Set(findShortTextCriteria(draft));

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
                invalid={shortCriteria.has("concessionName")}
                label={t(labels.concessionName)}
                maxLength={StringType.Text50}
                onChange={(event) =>
                    onChangeAction({ concessionName: event.target.value })
                }
                value={draft.concessionName}
            />
            <NkrMultiCombobox
                emptyText={multiSelectNoResults}
                label={t(labels.status)}
                onValuesChange={(values) =>
                    onChangeAction({ statuses: values })
                }
                options={toOptions(publicProcedureStatuses, statusKeywords, t)}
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
                label={t(labels.procedureType)}
                onValuesChange={(values) =>
                    onChangeAction({ procedureTypes: values })
                }
                options={toOptions(
                    publicProcedureTypes,
                    procedureTypeKeywords,
                    t,
                )}
                values={[...draft.procedureTypes]}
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
                        label: t(str.procedures.myProcedures.euThreshold.below),
                    },
                    {
                        value: thresholdFilterValue.above,
                        label: t(str.procedures.myProcedures.euThreshold.above),
                    },
                ]}
                value={draft.threshold}
            />
            {/* Two options that together mean "any" read better as a select
                with an "all" entry than as a multi-combobox. */}
            <NkrSelect
                label={t(labels.batchStatus)}
                onValueChange={(value) =>
                    onChangeAction({ batchStatus: value ?? anyValue })
                }
                options={[
                    { value: anyValue, label: anyPlaceholder },
                    {
                        value: batchStatusFilterValue.open,
                        label: t(str.procedures.batch.statuses.open),
                    },
                    {
                        value: batchStatusFilterValue.closed,
                        label: t(str.procedures.batch.statuses.closed),
                    },
                ]}
                value={draft.batchStatus}
            />
            {/* Spans the grid so the date criteria below it keep starting a row:
                an odd number of single-column fields above them would split
                every from/to pair across two rows. */}
            <div className="sm:col-span-2">
                <NkrSelect
                    label={t(labels.relatedConcession)}
                    onValueChange={(value) =>
                        onChangeAction({ relatedConcession: value ?? anyValue })
                    }
                    options={[
                        { value: anyValue, label: anyPlaceholder },
                        {
                            value: relatedConcessionFilterValue.with,
                            label: t(
                                str.procedures.publicRegister.relatedConcession
                                    .with,
                            ),
                        },
                        {
                            value: relatedConcessionFilterValue.without,
                            label: t(
                                str.procedures.publicRegister.relatedConcession
                                    .without,
                            ),
                        },
                    ]}
                    value={draft.relatedConcession}
                />
            </div>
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
            {showLifecyclePeriods && (
                <>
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
                    <NkrDatePicker
                        maxDate={draft.finishedTo}
                        label={labels.finishedFrom}
                        onValueChange={(date) =>
                            onChangeAction({ finishedFrom: date ?? null })
                        }
                        value={draft.finishedFrom}
                    />
                    <NkrDatePicker
                        minDate={draft.finishedFrom}
                        label={labels.finishedTo}
                        onValueChange={(date) =>
                            onChangeAction({ finishedTo: date ?? null })
                        }
                        value={draft.finishedTo}
                    />
                    <NkrDatePicker
                        maxDate={draft.suspendedTo}
                        label={labels.suspendedFrom}
                        onValueChange={(date) =>
                            onChangeAction({ suspendedFrom: date ?? null })
                        }
                        value={draft.suspendedFrom}
                    />
                    <NkrDatePicker
                        minDate={draft.suspendedFrom}
                        label={labels.suspendedTo}
                        onValueChange={(date) =>
                            onChangeAction({ suspendedTo: date ?? null })
                        }
                        value={draft.suspendedTo}
                    />
                    <NkrDatePicker
                        maxDate={draft.resumedTo}
                        label={labels.resumedFrom}
                        onValueChange={(date) =>
                            onChangeAction({ resumedFrom: date ?? null })
                        }
                        value={draft.resumedFrom}
                    />
                    <NkrDatePicker
                        minDate={draft.resumedFrom}
                        label={labels.resumedTo}
                        onValueChange={(date) =>
                            onChangeAction({ resumedTo: date ?? null })
                        }
                        value={draft.resumedTo}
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
                                publicProcedureSortableColumns,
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

"use client";

import dynamic from "next/dynamic";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
    formatAmount,
    formatCoordinate,
    formatDecimal,
    parseDecimalInput,
} from "@/building-blocks/application/format";
import {
    formValidationService,
    restrictNumericKeyDown,
    useAutosaveDraft,
    useFormAction,
    useRevealFirstInvalidField,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { concessionNameMaxLength } from "@/building-blocks/domain/concession-name-max-length";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { createUuid } from "@/building-blocks/domain/ids";
import type { JointConcedent } from "@/building-blocks/domain/joint-concedent";
import {
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { MigratedRecordEnrichmentSaveButton } from "@/components/common/migrated-record-enrichment-save-button";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { NkrCheckboxGroup } from "@/components/forms/nkr-checkbox-group";
import {
    NkrCpvPicker,
    NkrNutsPicker,
} from "@/components/forms/nkr-code-picker";
import {
    NkrCombobox,
    type NkrComboboxOption,
} from "@/components/forms/nkr-combobox";
import { NkrDateTimePicker } from "@/components/forms/nkr-date-time-picker";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrRowRemoveButton } from "@/components/forms/nkr-row-remove-button";
import { NkrSelect } from "@/components/forms/nkr-select";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import type { EnrichMigratedProcedureBasicDataFormInput } from "../../application/enrich-migrated-procedure-basic-data/enrich-migrated-procedure-basic-data.validation";
import type { UpdateDraftBasicDataFormInput } from "../../application/update-draft-basic-data/update-draft-basic-data.validation";
import {
    ConcessionSubjectType,
    isLegacyConcessionSubjectType,
} from "../../domain/concession-subject-type";
import type { ConstructionSubType } from "../../domain/construction-sub-type";
import { ProcedureStatus } from "../../domain/procedure-status";
import type { ProcedureType } from "../../domain/procedure-type";
import type { ServicesSubType } from "../../domain/services-sub-type";
import type { ProcedureBasicData } from "../../infrastructure/models/procedure-read-models";
import {
    concessionSubjectTypeLabels,
    constructionSubTypeLabels,
    durationCanChangeByOfferLabel,
    procedureTypeLabels,
    servicesSubTypeLabels,
    yesNoLabel,
} from "./procedure-basic-data-labels";

// Loaded client-side only: the MapTiler SDK touches `window` at import time and
// must never run during server rendering.
const LocationMapPicker = dynamic(
    () =>
        import("@/components/map/location-map-picker").then(
            (module) => module.LocationMapPicker,
        ),
    { ssr: false },
);

type AwardCriterionRow = {
    readonly key: string;
    readonly criterionName: string;
    readonly relativeWeight: string;
};

type BusinessActivityRow = {
    readonly key: string;
    readonly description: string;
};

type FormState = {
    readonly concessionName: string;
    readonly concedentName: string;
    readonly jointConcedents: readonly JointConcedent[];
    readonly concessionSubjectType: string | null;
    readonly isSectorActivity: string | null;
    readonly isReservedConcession: string | null;
    readonly cpvMain: string | null;
    readonly cpvAdditional: readonly string[];
    readonly constructionSubTypes: readonly string[];
    readonly servicesSubTypes: readonly string[];
    readonly businessActivities: readonly BusinessActivityRow[];
    readonly subjectShortDescription: string;
    readonly objectSettlement: string | null;
    readonly objectMunicipality: string | null;
    readonly objectNutsCode: string | null;
    readonly objectShortDescription: string;
    readonly concessionTerritory: string;
    readonly hasAccessories: string | null;
    readonly accessoriesDescription: string;
    readonly geoLat: string;
    readonly geoLng: string;
    readonly estimatedValueEur: string;
    readonly maxDurationMonths: string;
    readonly procedureType: string | null;
    readonly durationCanChangeByOffer: string | null;
    readonly submissionDeadline: Date | null;
    readonly euFunded: string | null;
    readonly euProjectInfo: string;
    readonly criteria: readonly AwardCriterionRow[];
};

const BOOLEAN_TRUE = "true";
const BOOLEAN_FALSE = "false";

function booleanToRadio(value: boolean | null): string | null {
    if (value === null) {
        return null;
    }
    return value ? BOOLEAN_TRUE : BOOLEAN_FALSE;
}

function radioToBoolean(value: string | null): boolean | null {
    if (value === null) {
        return null;
    }
    return value === BOOLEAN_TRUE;
}

function emptyToNull(value: string): string | null {
    const text = value.trim();
    return text === "" ? null : text;
}

// No criteria yet is an unset (null) draft field the domain allows; once any row
// exists the whole set is sent and the domain enforces the rules (every
// criterion named, weights summing to 100%). An invalid set fails the save and
// surfaces inline, so the criteria cannot silently drift away from 100%.
//
// Callers must only invoke this once `criteriaWeightsAreParsable` holds for
// `rows`: an unparsable weight has no real number to send, and coercing it to
// 0 would let a criterion the user never finished typing sneak past the
// domain's sum-to-100 check whenever the remaining rows already add up.
function criteriaToInput(
    rows: readonly AwardCriterionRow[],
): UpdateDraftBasicDataFormInput["awardCriteria"] {
    if (rows.length === 0) {
        return undefined;
    }

    return rows.map((row) => ({
        criterionName: row.criterionName.trim(),
        relativeWeight: parseDecimalInput(row.relativeWeight) ?? 0,
    }));
}

function criteriaWeightsAreParsable(
    rows: readonly AwardCriterionRow[],
): boolean {
    return rows.every((row) => parseDecimalInput(row.relativeWeight) !== null);
}

type BasicDataFormInput = Omit<
    EnrichMigratedProcedureBasicDataFormInput,
    "awardCriteria"
> &
    Pick<UpdateDraftBasicDataFormInput, "awardCriteria">;

function buildInput(procedureId: string, state: FormState): BasicDataFormInput {
    return {
        procedureId,
        concessionName: state.concessionName,
        concedentName: state.concedentName,
        jointConcedentNames: state.jointConcedents.map((row) => ({ ...row })),
        concessionSubjectType:
            (state.concessionSubjectType as ConcessionSubjectType | null) ??
            null,
        isSectorActivity: radioToBoolean(state.isSectorActivity),
        isReservedConcession: radioToBoolean(state.isReservedConcession),
        cpvMain: state.cpvMain ? emptyToNull(state.cpvMain) : null,
        cpvAdditional: [...state.cpvAdditional],
        constructionSubTypes: [...state.constructionSubTypes],
        servicesSubTypes: [...state.servicesSubTypes],
        businessActivities: state.businessActivities.map((row) => ({
            key: row.key,
            description: row.description,
        })),
        subjectShortDescription: emptyToNull(state.subjectShortDescription),
        objectSettlement: state.objectSettlement,
        objectMunicipality: state.objectMunicipality,
        objectNutsCode: state.objectNutsCode,
        objectShortDescription: emptyToNull(state.objectShortDescription),
        concessionTerritory: emptyToNull(state.concessionTerritory),
        hasAccessories: radioToBoolean(state.hasAccessories),
        accessoriesDescription: emptyToNull(state.accessoriesDescription),
        geoLat: parseDecimalInput(state.geoLat),
        geoLng: parseDecimalInput(state.geoLng),
        estimatedValueEur: parseDecimalInput(state.estimatedValueEur),
        maxDurationMonths: parseDecimalInput(state.maxDurationMonths),
        procedureType: (state.procedureType as ProcedureType | null) ?? null,
        durationCanChangeByOffer: radioToBoolean(
            state.durationCanChangeByOffer,
        ),
        submissionDeadline: state.submissionDeadline,
        awardCriteria: criteriaToInput(state.criteria),
        euFunded: radioToBoolean(state.euFunded),
        euProjectInfo: emptyToNull(state.euProjectInfo),
    };
}

function buildEnrichmentInput(
    procedureId: string,
    state: FormState,
): EnrichMigratedProcedureBasicDataFormInput {
    return {
        ...buildInput(procedureId, state),
        awardCriteria: criteriaToInput(state.criteria) ?? null,
    };
}

const unparsableCriteriaFailure = failure({
    kind: failureKind.validation,
    messageKeyword: str.core.validation.invalidNumber,
    issues: [
        {
            path: ["awardCriteria"],
            messageKeyword: str.core.validation.invalidNumber,
        },
    ],
});

// A procedure may not keep a legacy subject, so an open migrated one starts its
// enrichment with none and the concedent chooses a current one.
function hasLegacySubjectToReplace(procedure: ProcedureBasicData): boolean {
    return (
        procedure.isAwaitingEnrichment &&
        procedure.concessionSubjectType !== null &&
        isLegacyConcessionSubjectType(procedure.concessionSubjectType)
    );
}

function initialState(
    procedure: ProcedureBasicData,
    locale: CultureType,
): FormState {
    const replacesLegacySubject = hasLegacySubjectToReplace(procedure);

    return {
        concessionName: procedure.concessionName,
        concedentName: procedure.concedentName,
        jointConcedents: procedure.jointConcedents,
        concessionSubjectType: replacesLegacySubject
            ? null
            : procedure.concessionSubjectType,
        isSectorActivity: booleanToRadio(procedure.isSectorActivity),
        isReservedConcession: booleanToRadio(procedure.isReservedConcession),
        cpvMain: procedure.cpvMain,
        cpvAdditional: procedure.cpvAdditional,
        constructionSubTypes: replacesLegacySubject
            ? []
            : procedure.constructionSubTypes,
        servicesSubTypes: replacesLegacySubject
            ? []
            : procedure.servicesSubTypes,
        businessActivities: procedure.businessActivities.map((activity) => ({
            key: activity.key,
            description: activity.description,
        })),
        subjectShortDescription: procedure.subjectShortDescription ?? "",
        objectSettlement: procedure.objectSettlement,
        objectMunicipality: procedure.objectMunicipality,
        objectNutsCode: procedure.objectNutsCode,
        objectShortDescription: procedure.objectShortDescription ?? "",
        concessionTerritory: procedure.concessionTerritory ?? "",
        hasAccessories: booleanToRadio(procedure.hasAccessories),
        accessoriesDescription: procedure.accessoriesDescription ?? "",
        geoLat: formatDecimal(procedure.geoLat, locale),
        geoLng: formatDecimal(procedure.geoLng, locale),
        estimatedValueEur: formatDecimal(procedure.estimatedValueEur, locale),
        maxDurationMonths: formatDecimal(procedure.maxDurationMonths, locale),
        procedureType: procedure.procedureType,
        durationCanChangeByOffer: booleanToRadio(
            procedure.durationCanChangeByOffer,
        ),
        submissionDeadline: procedure.submissionDeadline,
        euFunded: booleanToRadio(procedure.euFunded),
        euProjectInfo: procedure.euProjectInfo ?? "",
        criteria: (procedure.awardCriteria ?? []).map((criterion, index) => ({
            key: `row-${index}`,
            criterionName: criterion.criterionName,
            relativeWeight: formatDecimal(criterion.relativeWeight, locale),
        })),
    };
}

// The locked subject's hint names the way back on a draft, where deleting the
// notice draft frees it, and only the reason on an amendment, where nothing can.
function subjectLockedHintKeyword(procedure: ProcedureBasicData): Keyword {
    return procedure.isAmendment
        ? str.procedures.basicData.subjectLockedAmendmentHint
        : str.procedures.basicData.subjectLockedHint;
}

function formatBgnAmountHint(
    bgn: number | null,
    locale: CultureType,
    t: ReturnType<typeof useTranslator>,
): string | undefined {
    return bgn === null
        ? undefined
        : t(str.common.migratedRecord.bgnAmountHint, {
              bgn: formatAmount(bgn, locale),
          });
}

const municipalityOptions: readonly NkrComboboxOption[] =
    municipalities.all.map((municipality) => ({
        value: municipality.id,
        label: municipality.name,
    }));

export function ProcedureBasicDataForm({
    action,
    enrichAction,
    procedure,
}: {
    readonly action: (input: UpdateDraftBasicDataFormInput) => Promise<Result>;
    readonly enrichAction: (
        input: EnrichMigratedProcedureBasicDataFormInput,
    ) => Promise<Result>;
    readonly procedure: ProcedureBasicData;
}) {
    const t = useTranslator();
    const locale = useLocale();
    const [state, setState] = useState<FormState>(() =>
        initialState(procedure, locale),
    );
    const latestStateRef = useRef(state);
    const submittedStateRef = useRef<FormState | null>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const nextCriterionKey = useRef((procedure.awardCriteria ?? []).length);
    const procedureId = procedure.id;
    const isEnrichment = procedure.isAwaitingEnrichment;
    const isReadOnly =
        procedure.status !== ProcedureStatus.Draft && !isEnrichment;
    const isSubjectLocked = procedure.isSubjectLocked;
    const [isDirty, setIsDirty] = useState(false);

    const autosave = useAutosaveDraft<UpdateDraftBasicDataFormInput>({
        action,
        successMessage: str.procedures.basicData.saved,
    });
    const scheduleSave = autosave.scheduleSave;

    useEffect(() => {
        latestStateRef.current = state;
    }, [state]);

    const enrichment = useFormAction<unknown>({
        action: () => {
            submittedStateRef.current = state;
            return criteriaWeightsAreParsable(state.criteria)
                ? enrichAction(buildEnrichmentInput(procedureId, state))
                : Promise.resolve(unparsableCriteriaFailure);
        },
        successMessage: str.procedures.basicData.saved,
        // An edit made while the save was in flight is not in the saved
        // request, so it must keep the form dirty.
        onSuccessAction: () => {
            if (latestStateRef.current === submittedStateRef.current) {
                setIsDirty(false);
            }
        },
        onErrorAction: (enrichmentError) => {
            if (enrichmentError.issues?.length) {
                toast.error(t(str.common.migratedRecord.enrichment.saveFailed));
            }
        },
    });
    const error = isEnrichment ? enrichment.error : autosave.error;
    useRevealFirstInvalidField(
        formRef,
        enrichment.error,
        () => latestStateRef.current === submittedStateRef.current,
    );

    const unsavedChanges = useUnsavedChangesGuard({
        isDirty: isEnrichment && isDirty,
    });

    // An enrichment is saved once, explicitly, so a change only marks the form
    // dirty. A draft autosaves instead, but a weight the user has not finished
    // typing has no valid number to send; skipping the save here (rather than
    // letting `criteriaToInput` coerce it to 0) is what keeps a half-edited
    // criterion from reaching the domain's sum-to-100 check as a false 0%.
    const handleChange = useCallback(
        (next: FormState) => {
            if (isEnrichment) {
                setIsDirty(true);
                return;
            }
            if (!criteriaWeightsAreParsable(next.criteria)) {
                return;
            }
            scheduleSave(buildInput(procedureId, next));
        },
        [isEnrichment, procedureId, scheduleSave],
    );

    // Stable across renders: functional setState, no captured `state`. Handlers
    // built on it keep a constant identity, so the memoized fields below only
    // re-render when their own value changes — a keystroke in one field does not
    // re-render the others (notably the settlement combobox and the map).
    const patch = useCallback(
        (fields: Partial<FormState>) => {
            setState((current) => {
                const next = { ...current, ...fields };
                handleChange(next);
                return next;
            });
        },
        [handleChange],
    );

    const setText = useCallback(
        (field: keyof FormState) => (value: string) =>
            patch({ [field]: value }),
        [patch],
    );
    const setChoice = useCallback(
        (field: keyof FormState) => (value: string | null) =>
            patch({ [field]: value }),
        [patch],
    );

    const setters = useMemo(
        () => ({
            concessionName: setText("concessionName"),
            concedentName: setText("concedentName"),
            subjectShortDescription: setText("subjectShortDescription"),
            objectShortDescription: setText("objectShortDescription"),
            concessionTerritory: setText("concessionTerritory"),
            accessoriesDescription: setText("accessoriesDescription"),
            geoLat: setText("geoLat"),
            geoLng: setText("geoLng"),
            estimatedValueEur: setText("estimatedValueEur"),
            maxDurationMonths: setText("maxDurationMonths"),
            euProjectInfo: setText("euProjectInfo"),
            cpvMain: setChoice("cpvMain"),
            concessionSubjectType: setChoice("concessionSubjectType"),
            isSectorActivity: setChoice("isSectorActivity"),
            isReservedConcession: setChoice("isReservedConcession"),
            objectNutsCode: setChoice("objectNutsCode"),
            hasAccessories: setChoice("hasAccessories"),
            procedureType: setChoice("procedureType"),
            durationCanChangeByOffer: setChoice("durationCanChangeByOffer"),
            euFunded: setChoice("euFunded"),
        }),
        [setText, setChoice],
    );

    const updateJointConcedentName = useCallback(
        (organizationId: string, concedentName: string) =>
            setState((current) => {
                const next = {
                    ...current,
                    jointConcedents: current.jointConcedents.map((row) =>
                        row.organizationId === organizationId
                            ? { ...row, concedentName }
                            : row,
                    ),
                };
                handleChange(next);
                return next;
            }),
        [handleChange],
    );

    // Selecting a municipality invalidates the settlement, so it is cleared.
    const setMunicipality = useCallback(
        (value: string | null) =>
            patch({ objectMunicipality: value, objectSettlement: null }),
        [patch],
    );
    const setSettlement = useCallback(
        (value: string | null) => patch({ objectSettlement: value }),
        [patch],
    );
    const setCpvAdditional = useCallback(
        (values: string[]) => patch({ cpvAdditional: values }),
        [patch],
    );
    // Switching the subject type clears the other type's sub-selections, so a
    // Construction procedure never keeps stray Services sub-types (and vice
    // versa), which the domain would otherwise reject.
    const setSubjectType = useCallback(
        (value: string | null) =>
            patch({
                concessionSubjectType: value,
                constructionSubTypes: [],
                servicesSubTypes: [],
            }),
        [patch],
    );
    const setConstructionSubTypes = useCallback(
        (values: string[]) => patch({ constructionSubTypes: values }),
        [patch],
    );
    const setServicesSubTypes = useCallback(
        (values: string[]) => patch({ servicesSubTypes: values }),
        [patch],
    );
    const setSubmissionDeadline = useCallback(
        (value: Date | undefined) =>
            patch({ submissionDeadline: value ?? null }),
        [patch],
    );

    const setCoordinates = useCallback(
        (lat: number, lng: number) =>
            patch({
                geoLat: formatCoordinate(lat, locale),
                geoLng: formatCoordinate(lng, locale),
            }),
        [locale, patch],
    );

    const addCriterion = useCallback(() => {
        const key = `row-${nextCriterionKey.current}`;
        nextCriterionKey.current += 1;
        setState((current) => {
            const next = {
                ...current,
                criteria: [
                    ...current.criteria,
                    { key, criterionName: "", relativeWeight: "" },
                ],
            };
            handleChange(next);
            return next;
        });
    }, [handleChange]);

    const removeCriterion = useCallback(
        (key: string) => {
            setState((current) => {
                const next = {
                    ...current,
                    criteria: current.criteria.filter((row) => row.key !== key),
                };
                handleChange(next);
                return next;
            });
        },
        [handleChange],
    );

    const updateCriterion = useCallback(
        (
            key: string,
            field: "criterionName" | "relativeWeight",
            value: string,
        ) => {
            setState((current) => {
                const next = {
                    ...current,
                    criteria: current.criteria.map((row) =>
                        row.key === key ? { ...row, [field]: value } : row,
                    ),
                };
                handleChange(next);
                return next;
            });
        },
        [handleChange],
    );

    const addBusinessActivity = useCallback(() => {
        setState((current) => {
            const next = {
                ...current,
                businessActivities: [
                    ...current.businessActivities,
                    { key: createUuid(), description: "" },
                ],
            };
            handleChange(next);
            return next;
        });
    }, [handleChange]);

    const removeBusinessActivity = useCallback(
        (key: string) => {
            setState((current) => {
                const next = {
                    ...current,
                    businessActivities: current.businessActivities.filter(
                        (row) => row.key !== key,
                    ),
                };
                handleChange(next);
                return next;
            });
        },
        [handleChange],
    );

    const updateBusinessActivity = useCallback(
        (key: string, description: string) => {
            setState((current) => {
                const next = {
                    ...current,
                    businessActivities: current.businessActivities.map((row) =>
                        row.key === key ? { ...row, description } : row,
                    ),
                };
                handleChange(next);
                return next;
            });
        },
        [handleChange],
    );

    // Only the selected municipality's settlements are offered, keeping the
    // combobox list small instead of loading all ~5k settlements at once.
    const settlementOptions = useMemo<readonly NkrComboboxOption[]>(
        () =>
            state.objectMunicipality
                ? settlements
                      .getByMunicipalityId(state.objectMunicipality)
                      .map((settlement) => ({
                          value: settlement.id,
                          label: settlement.name,
                      }))
                : [],
        [state.objectMunicipality],
    );

    const criteriaSum = useMemo(() => {
        const total = state.criteria.reduce(
            (sum, row) => sum + (parseDecimalInput(row.relativeWeight) ?? 0),
            0,
        );
        return Math.round(total * 100) / 100;
    }, [state.criteria]);
    // An unparsable weight blocks the save before it ever reaches the server,
    // so the corresponding validation error must come from here rather than
    // waiting on a round trip that handleChange never makes.
    const criteriaError = criteriaWeightsAreParsable(state.criteria)
        ? formValidationService.getFieldValidationError(
              error,
              "awardCriteria",
              t,
          )
        : t(str.core.validation.invalidNumber);
    const businessActivitiesError =
        formValidationService.getFieldValidationError(
            error,
            "businessActivities",
            t,
        );

    const procedureTypeOptions = useMemo(
        () =>
            Object.entries(procedureTypeLabels).map(([value, keyword]) => ({
                value: value as ProcedureType,
                label: t(keyword),
            })),
        [t],
    );

    const yesNoOptions = useMemo(
        () => [
            { value: BOOLEAN_TRUE, label: t(yesNoLabel(true)) },
            { value: BOOLEAN_FALSE, label: t(yesNoLabel(false)) },
        ],
        [t],
    );

    // No procedure may choose a legacy subject; one migrated as closed only
    // displays the subject it was imported with.
    const storedSubjectType = hasLegacySubjectToReplace(procedure)
        ? null
        : procedure.concessionSubjectType;
    const subjectTypeOptions = useMemo(
        () =>
            Object.entries(concessionSubjectTypeLabels)
                .filter(
                    ([value]) =>
                        !isLegacyConcessionSubjectType(
                            value as ConcessionSubjectType,
                        ) || value === storedSubjectType,
                )
                .map(([value, keyword]) => ({
                    value: value as ConcessionSubjectType,
                    label: t(keyword),
                })),
        [storedSubjectType, t],
    );

    const constructionSubTypeOptions = useMemo(
        () =>
            Object.entries(constructionSubTypeLabels).map(
                ([value, keyword]) => ({
                    value: value as ConstructionSubType,
                    label: t(keyword),
                }),
            ),
        [t],
    );

    const servicesSubTypeOptions = useMemo(
        () =>
            Object.entries(servicesSubTypeLabels).map(([value, keyword]) => ({
                value: value as ServicesSubType,
                label: t(keyword),
            })),
        [t],
    );

    const durationOptions = useMemo(
        () => [
            {
                value: BOOLEAN_TRUE,
                label: t(durationCanChangeByOfferLabel(true)),
            },
            {
                value: BOOLEAN_FALSE,
                label: t(durationCanChangeByOfferLabel(false)),
            },
        ],
        [t],
    );

    const searchPlaceholder = t(
        str.procedures.basicData.objectSection.searchPlaceholder,
    );
    const noResults = t(str.procedures.basicData.objectSection.noResults);

    return (
        <NkrForm
            error={error}
            noValidate
            onSubmit={isEnrichment ? enrichment.formProps.onSubmit : undefined}
            ref={formRef}
        >
            {/* Only a draft is editable — the Server Action enforces it, and a
                disabled fieldset mirrors that in the UI without every field
                having to opt in. */}
            <FieldSet className="grid gap-8" disabled={isReadOnly}>
                <FormSection
                    title={t(str.procedures.basicData.nameSection.title)}
                >
                    <MemoTextField
                        characterLimit={concessionNameMaxLength(
                            procedure.isAboveEuropeanThreshold,
                        )}
                        label={t(
                            str.procedures.basicData.nameSection.concessionName,
                        )}
                        multiline
                        name="concessionName"
                        onValueChange={setters.concessionName}
                        required
                        value={state.concessionName}
                    />
                    <MemoTextField
                        characterLimit={StringType.Text100}
                        label={t(
                            str.procedures.basicData.nameSection.concedentName,
                        )}
                        name="concedentName"
                        onValueChange={setters.concedentName}
                        showRequiredMark
                        value={state.concedentName}
                    />
                    {state.jointConcedents.map((row, index) => (
                        <JointConcedentNameField
                            index={index}
                            key={row.organizationId}
                            label={t(
                                str.procedures.basicData.nameSection
                                    .jointConcedentName,
                                { position: index + 1 },
                            )}
                            onUpdate={updateJointConcedentName}
                            row={row}
                        />
                    ))}
                </FormSection>

                <FormSection
                    title={t(str.procedures.basicData.thresholdSection.title)}
                >
                    <p className="text-sm">
                        {t(
                            procedure.isAboveEuropeanThreshold
                                ? str.procedures.basicData.thresholdSection
                                      .above
                                : str.procedures.basicData.thresholdSection
                                      .below,
                        )}
                    </p>
                </FormSection>

                <FormSection
                    title={t(str.procedures.basicData.subjectSection.title)}
                >
                    {/* Above the European threshold the subject decides the
                        opening notice's form, fixed from the moment the notice
                        draft exists; the hint names the way back. */}
                    {isSubjectLocked && !isReadOnly && (
                        <NkrMessage
                            description={subjectLockedHintKeyword(procedure)}
                            variant="info"
                        />
                    )}
                    <MemoRadioGroup
                        disabled={isReadOnly || isSubjectLocked}
                        label={t(
                            str.procedures.basicData.subjectSection.subjectType,
                        )}
                        name="concessionSubjectType"
                        onValueChange={setSubjectType}
                        options={subjectTypeOptions}
                        showRequiredMark
                        value={state.concessionSubjectType}
                    />
                    {state.concessionSubjectType ===
                        ConcessionSubjectType.Construction && (
                        <NkrCheckboxGroup
                            disabled={isReadOnly || isSubjectLocked}
                            label={t(
                                str.procedures.basicData.subjectSection
                                    .constructionSubTypes,
                            )}
                            name="constructionSubTypes"
                            onValuesChange={setConstructionSubTypes}
                            options={constructionSubTypeOptions}
                            showRequiredMark
                            values={state.constructionSubTypes}
                        />
                    )}
                    {state.concessionSubjectType ===
                        ConcessionSubjectType.Services && (
                        <NkrCheckboxGroup
                            disabled={isReadOnly || isSubjectLocked}
                            label={t(
                                str.procedures.basicData.subjectSection
                                    .servicesSubTypes,
                            )}
                            name="servicesSubTypes"
                            onValuesChange={setServicesSubTypes}
                            options={servicesSubTypeOptions}
                            showRequiredMark
                            values={state.servicesSubTypes}
                        />
                    )}
                    <MemoTextField
                        characterLimit={StringType.Text8000}
                        label={t(
                            str.procedures.basicData.subjectSection
                                .shortDescription,
                        )}
                        multiline
                        name="subjectShortDescription"
                        onValueChange={setters.subjectShortDescription}
                        showRequiredMark
                        value={state.subjectShortDescription}
                    />
                    <MemoRadioGroup
                        disabled={isReadOnly}
                        label={t(
                            str.procedures.basicData.subjectSection
                                .isSectorActivity,
                        )}
                        name="isSectorActivity"
                        onValueChange={setters.isSectorActivity}
                        options={yesNoOptions}
                        showRequiredMark
                        value={state.isSectorActivity}
                    />
                    <MemoRadioGroup
                        disabled={isReadOnly}
                        label={t(
                            str.procedures.basicData.subjectSection
                                .isReservedConcession,
                        )}
                        name="isReservedConcession"
                        onValueChange={setters.isReservedConcession}
                        options={yesNoOptions}
                        showRequiredMark
                        value={state.isReservedConcession}
                    />
                    <NkrCpvPicker
                        disabled={isReadOnly}
                        label={t(
                            str.procedures.basicData.subjectSection.cpvMain,
                        )}
                        name="cpvMain"
                        onValueChange={setters.cpvMain}
                        showRequiredMark
                        value={state.cpvMain}
                    />
                    <NkrCpvPicker
                        disabled={isReadOnly}
                        label={t(
                            str.procedures.basicData.subjectSection
                                .cpvAdditional,
                        )}
                        multiple
                        name="cpvAdditional"
                        onValuesChange={setCpvAdditional}
                        values={state.cpvAdditional}
                    />
                </FormSection>

                <FormSection
                    title={t(
                        str.procedures.basicData.businessActivitiesSection
                            .title,
                    )}
                >
                    <p className="text-sm text-muted-foreground">
                        {t(
                            str.procedures.basicData.businessActivitiesSection
                                .hint,
                        )}
                    </p>
                    <div className="flex justify-end">
                        <Button
                            color="blue"
                            disabled={isReadOnly}
                            emphasis="secondary"
                            onClick={addBusinessActivity}
                            size="sm"
                            type="button"
                        >
                            {t(
                                str.procedures.basicData
                                    .businessActivitiesSection.addActivity,
                            )}
                        </Button>
                    </div>
                    <div className="grid gap-3">
                        {state.businessActivities.map((row) => (
                            <BusinessActivityRowFields
                                descriptionLabel={t(
                                    str.procedures.basicData
                                        .businessActivitiesSection.description,
                                )}
                                disabled={isReadOnly}
                                key={row.key}
                                onRemove={removeBusinessActivity}
                                onUpdate={updateBusinessActivity}
                                removeLabel={t(
                                    str.procedures.basicData
                                        .businessActivitiesSection
                                        .removeActivity,
                                )}
                                row={row}
                            />
                        ))}
                    </div>
                    {businessActivitiesError && (
                        <FieldError className="text-sm">
                            {businessActivitiesError}
                        </FieldError>
                    )}
                </FormSection>

                <FormSection
                    title={t(str.procedures.basicData.objectSection.title)}
                >
                    <div className="grid gap-4 sm:grid-cols-3">
                        <LocationCombobox
                            disabled={isReadOnly}
                            label={t(
                                str.procedures.basicData.objectSection
                                    .municipality,
                            )}
                            name="objectMunicipality"
                            noResultsText={noResults}
                            onChange={setMunicipality}
                            options={municipalityOptions}
                            placeholder={searchPlaceholder}
                            showRequiredMark
                            value={state.objectMunicipality}
                        />
                        <LocationCombobox
                            disabled={isReadOnly || !state.objectMunicipality}
                            label={t(
                                str.procedures.basicData.objectSection
                                    .settlement,
                            )}
                            name="objectSettlement"
                            noResultsText={noResults}
                            onChange={setSettlement}
                            options={settlementOptions}
                            placeholder={searchPlaceholder}
                            showRequiredMark
                            value={state.objectSettlement}
                        />
                        <NkrNutsPicker
                            disabled={isReadOnly}
                            label={t(
                                str.procedures.basicData.objectSection.nutsCode,
                            )}
                            name="objectNutsCode"
                            onValueChange={setters.objectNutsCode}
                            showRequiredMark
                            value={state.objectNutsCode}
                        />
                    </div>
                    <MemoTextField
                        characterLimit={StringType.Text8000}
                        label={t(
                            str.procedures.basicData.objectSection
                                .shortDescription,
                        )}
                        multiline
                        name="objectShortDescription"
                        onValueChange={setters.objectShortDescription}
                        showRequiredMark
                        value={state.objectShortDescription}
                    />
                    <MemoTextField
                        characterLimit={
                            state.concessionSubjectType ===
                            ConcessionSubjectType.Construction
                                ? StringType.Text8000
                                : undefined
                        }
                        label={t(
                            str.procedures.basicData.objectSection
                                .concessionTerritory,
                        )}
                        multiline
                        name="concessionTerritory"
                        onValueChange={setters.concessionTerritory}
                        showRequiredMark={
                            state.concessionSubjectType ===
                            ConcessionSubjectType.Construction
                        }
                        value={state.concessionTerritory}
                    />
                    <MemoRadioGroup
                        disabled={isReadOnly}
                        label={t(
                            str.procedures.basicData.objectSection
                                .hasAccessories,
                        )}
                        name="hasAccessories"
                        onValueChange={setters.hasAccessories}
                        options={yesNoOptions}
                        value={state.hasAccessories}
                    />
                    {state.hasAccessories === BOOLEAN_TRUE && (
                        <MemoTextField
                            characterLimit={StringType.Text20000}
                            label={t(
                                str.procedures.basicData.objectSection
                                    .accessoriesDescription,
                            )}
                            multiline
                            name="accessoriesDescription"
                            onValueChange={setters.accessoriesDescription}
                            showRequiredMark
                            value={state.accessoriesDescription}
                        />
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <MemoTextField
                            allowNegative
                            inputMode="decimal"
                            label={t(
                                str.procedures.basicData.objectSection.geoLat,
                            )}
                            name="geoLat"
                            onValueChange={setters.geoLat}
                            showRequiredMark
                            type="text"
                            value={state.geoLat}
                        />
                        <MemoTextField
                            allowNegative
                            inputMode="decimal"
                            label={t(
                                str.procedures.basicData.objectSection.geoLng,
                            )}
                            name="geoLng"
                            onValueChange={setters.geoLng}
                            showRequiredMark
                            type="text"
                            value={state.geoLng}
                        />
                    </div>
                    <LocationMapPicker
                        latitude={parseDecimalInput(state.geoLat)}
                        longitude={parseDecimalInput(state.geoLng)}
                        missingApiKeyMessage={t(
                            str.procedures.basicData.objectSection
                                .mapMissingApiKey,
                        )}
                        onChangeAction={setCoordinates}
                        readOnly={isReadOnly}
                        searchPlaceholder={t(
                            str.procedures.basicData.objectSection
                                .mapSearchPlaceholder,
                        )}
                    />
                </FormSection>

                <FormSection
                    title={t(str.procedures.basicData.termsSection.title)}
                >
                    <MemoTextField
                        description={formatBgnAmountHint(
                            procedure.estimatedValueBgn,
                            locale,
                            t,
                        )}
                        inputMode="decimal"
                        label={t(
                            str.procedures.basicData.termsSection
                                .estimatedValueEur,
                        )}
                        name="estimatedValueEur"
                        onValueChange={setters.estimatedValueEur}
                        showRequiredMark
                        type="text"
                        value={state.estimatedValueEur}
                    />
                    <MemoTextField
                        inputMode="numeric"
                        label={t(
                            str.procedures.basicData.termsSection
                                .maxDurationMonths,
                        )}
                        name="maxDurationMonths"
                        onValueChange={setters.maxDurationMonths}
                        showRequiredMark
                        type="text"
                        value={state.maxDurationMonths}
                    />
                    <NkrSelect
                        disabled={isReadOnly}
                        showRequiredMark
                        label={t(
                            str.procedures.basicData.termsSection.procedureType,
                        )}
                        name="procedureType"
                        onValueChange={(value) =>
                            setters.procedureType(value ? String(value) : null)
                        }
                        options={procedureTypeOptions}
                        placeholder={t(
                            str.procedures.basicData.termsSection
                                .procedureTypePlaceholder,
                        )}
                        value={state.procedureType ?? ""}
                    />
                    <MemoRadioGroup
                        disabled={isReadOnly}
                        label={t(
                            str.procedures.basicData.termsSection
                                .durationCanChangeByOffer,
                        )}
                        name="durationCanChangeByOffer"
                        onValueChange={setters.durationCanChangeByOffer}
                        options={durationOptions}
                        showRequiredMark
                        value={state.durationCanChangeByOffer}
                    />
                    <FieldSet>
                        <FieldLegend
                            requiredLabel={t(str.core.field.required)}
                            showRequiredMark
                        >
                            {t(
                                str.procedures.basicData.termsSection
                                    .submissionDeadline,
                            )}
                        </FieldLegend>
                        <NkrDateTimePicker
                            disabled={isReadOnly}
                            dateLabel={
                                str.procedures.basicData.termsSection
                                    .submissionDeadlineDate
                            }
                            name="submissionDeadline"
                            onValueChange={setSubmissionDeadline}
                            showRequiredMark
                            timeLabel={
                                str.procedures.basicData.termsSection
                                    .submissionDeadlineTime
                            }
                            value={state.submissionDeadline}
                        />
                    </FieldSet>
                </FormSection>

                <FormSection
                    title={t(str.procedures.basicData.criteriaSection.title)}
                >
                    <FieldSet>
                        <FieldLegend
                            requiredLabel={t(str.core.field.required)}
                            showRequiredMark
                        >
                            {t(
                                str.procedures.basicData.criteriaSection
                                    .awardCriteria,
                            )}
                        </FieldLegend>
                        <p className="text-sm text-muted-foreground">
                            {t(str.procedures.basicData.criteriaSection.hint)}
                        </p>
                        <div className="grid gap-3">
                            {state.criteria.map((row) => (
                                <CriterionRow
                                    criterionNameLabel={t(
                                        str.procedures.basicData.criteriaSection
                                            .criterionName,
                                    )}
                                    disabled={isReadOnly}
                                    key={row.key}
                                    onRemove={removeCriterion}
                                    onUpdate={updateCriterion}
                                    removeLabel={t(
                                        str.procedures.basicData.criteriaSection
                                            .remove,
                                    )}
                                    row={row}
                                    weightLabel={t(
                                        str.procedures.basicData.criteriaSection
                                            .weight,
                                    )}
                                />
                            ))}
                        </div>
                        <div className="flex items-center justify-between gap-4">
                            <Button
                                color="blue"
                                disabled={isReadOnly}
                                emphasis="secondary"
                                onClick={addCriterion}
                                size="sm"
                                type="button"
                            >
                                {t(
                                    str.procedures.basicData.criteriaSection
                                        .add,
                                )}
                            </Button>
                            <span
                                className={
                                    criteriaError
                                        ? "text-sm font-bold text-destructive"
                                        : "text-sm font-bold"
                                }
                            >
                                {t(
                                    str.procedures.basicData.criteriaSection
                                        .sum,
                                )}
                                : {formatDecimal(criteriaSum, locale)}%
                            </span>
                        </div>
                        {criteriaError && (
                            <FieldError className="text-sm">
                                {criteriaError}
                            </FieldError>
                        )}
                    </FieldSet>
                    <MemoRadioGroup
                        disabled={isReadOnly}
                        label={t(str.procedures.basicData.euSection.euFunded)}
                        name="euFunded"
                        onValueChange={setters.euFunded}
                        options={yesNoOptions}
                        showRequiredMark
                        value={state.euFunded}
                    />
                    {state.euFunded === BOOLEAN_TRUE && (
                        <MemoTextField
                            characterLimit={StringType.Text500}
                            label={t(
                                str.procedures.basicData.euSection.projectInfo,
                            )}
                            multiline
                            name="euProjectInfo"
                            onValueChange={setters.euProjectInfo}
                            showRequiredMark
                            value={state.euProjectInfo}
                        />
                    )}
                </FormSection>
            </FieldSet>
            {isEnrichment && (
                <div className="mt-8 flex justify-end">
                    <MigratedRecordEnrichmentSaveButton
                        confirmDescription={
                            str.common.migratedRecord.enrichment
                                .confirmProcedureDescription
                        }
                        isPending={enrichment.isPending}
                        onConfirmAction={() => formRef.current?.requestSubmit()}
                    />
                </div>
            )}
            <NkrUnsavedChangesDialog
                onDiscardAction={unsavedChanges.confirmDiscard}
                onKeepEditingAction={unsavedChanges.keepEditing}
                open={unsavedChanges.isDialogOpen}
            />
        </NkrForm>
    );
}

function FormSection({
    title,
    children,
}: {
    readonly title: string;
    readonly children: React.ReactNode;
}) {
    return (
        <section className="grid grid-cols-[minmax(0,1fr)] gap-y-6 gap-x-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 flex-wrap">
                <h2 className="font-bold">{title}</h2>
            </div>
            {children}
        </section>
    );
}

// Memoized text/number/textarea field with a value-only change callback. The
// callback identity is stable (see `setters`), so a keystroke in one field does
// not re-render the others.
const MemoTextField = memo(function MemoTextField({
    multiline = false,
    label,
    description,
    name,
    type,
    inputMode,
    step,
    required,
    showRequiredMark = required,
    allowNegative = false,
    characterLimit,
    value,
    onValueChange,
}: {
    readonly multiline?: boolean;
    readonly label: string;
    readonly description?: string;
    readonly name: string;
    readonly type?: string;
    readonly inputMode?: "decimal" | "numeric";
    readonly step?: string;
    readonly required?: boolean;
    readonly showRequiredMark?: boolean;
    readonly allowNegative?: boolean;
    readonly characterLimit?: number;
    readonly value: string;
    readonly onValueChange: (value: string) => void;
}) {
    if (multiline) {
        return (
            <NkrTextarea
                characterLimit={characterLimit}
                showRequiredMark={showRequiredMark}
                description={description}
                label={label}
                name={name}
                onChange={(event) => onValueChange(event.target.value)}
                required={required}
                value={value}
            />
        );
    }
    return (
        <NkrTextInput
            characterLimit={characterLimit}
            showRequiredMark={showRequiredMark}
            description={description}
            inputMode={inputMode}
            label={label}
            name={name}
            onChange={(event) => onValueChange(event.target.value)}
            onKeyDown={
                inputMode &&
                ((event) =>
                    restrictNumericKeyDown(event, {
                        allowDecimal: inputMode === "decimal",
                        allowNegative,
                    }))
            }
            required={required}
            step={step}
            type={type}
            value={value}
        />
    );
});

const JointConcedentNameField = memo(function JointConcedentNameField({
    index,
    label,
    row,
    onUpdate,
}: {
    readonly index: number;
    readonly label: string;
    readonly row: JointConcedent;
    readonly onUpdate: (organizationId: string, concedentName: string) => void;
}) {
    return (
        <NkrTextInput
            characterLimit={StringType.Text100}
            label={label}
            name={`jointConcedentNames.${index}.concedentName`}
            onChange={(event) =>
                onUpdate(row.organizationId, event.target.value)
            }
            showRequiredMark
            value={row.concedentName}
        />
    );
});

const MemoRadioGroup = memo(function MemoRadioGroup({
    label,
    name,
    options,
    value,
    onValueChange,
    disabled,
    showRequiredMark,
}: {
    readonly label: string;
    readonly name: string;
    readonly options: ReadonlyArray<{ value: string; label: React.ReactNode }>;
    readonly value: string | null;
    readonly onValueChange: (value: string) => void;
    readonly disabled?: boolean;
    readonly showRequiredMark?: boolean;
}) {
    return (
        <NkrRadioGroup
            showRequiredMark={showRequiredMark}
            disabled={disabled}
            label={label}
            name={name}
            onValueChange={onValueChange}
            options={options}
            value={value}
        />
    );
});

// Id-based wrapper over `NkrCombobox`: base-ui is controlled by the selected
// option object, but the form only tracks ids, so it translates both ways.
const LocationCombobox = memo(function LocationCombobox({
    name,
    label,
    placeholder,
    options,
    value,
    onChange,
    disabled,
    noResultsText,
    showRequiredMark,
}: {
    readonly name: string;
    readonly label: string;
    readonly placeholder?: string;
    readonly options: readonly NkrComboboxOption[];
    readonly value: string | null;
    readonly onChange: (value: string | null) => void;
    readonly disabled?: boolean;
    readonly noResultsText: string;
    readonly showRequiredMark?: boolean;
}) {
    const selectedOption =
        options.find((option) => option.value === value) ?? null;

    return (
        <NkrCombobox
            showRequiredMark={showRequiredMark}
            disabled={disabled}
            emptyText={noResultsText}
            label={label}
            name={name}
            onValueChange={(option: NkrComboboxOption | null) =>
                onChange(option?.value ?? null)
            }
            options={options}
            placeholder={placeholder}
            value={selectedOption}
        />
    );
});

const CriterionRow = memo(function CriterionRow({
    row,
    criterionNameLabel,
    weightLabel,
    removeLabel,
    onUpdate,
    onRemove,
    disabled,
}: {
    readonly row: AwardCriterionRow;
    readonly criterionNameLabel: string;
    readonly weightLabel: string;
    readonly removeLabel: string;
    readonly onUpdate: (
        key: string,
        field: "criterionName" | "relativeWeight",
        value: string,
    ) => void;
    readonly onRemove: (key: string) => void;
    readonly disabled?: boolean;
}) {
    return (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_auto] sm:items-start">
            <NkrTextInput
                label={criterionNameLabel}
                onChange={(event) =>
                    onUpdate(row.key, "criterionName", event.target.value)
                }
                showRequiredMark
                value={row.criterionName}
            />
            <NkrTextInput
                inputMode="decimal"
                label={weightLabel}
                onChange={(event) =>
                    onUpdate(row.key, "relativeWeight", event.target.value)
                }
                onKeyDown={(event) =>
                    restrictNumericKeyDown(event, { allowDecimal: true })
                }
                showRequiredMark
                type="text"
                value={row.relativeWeight}
            />
            <NkrRowRemoveButton
                disabled={disabled}
                label={removeLabel}
                onRemove={() => onRemove(row.key)}
            />
        </div>
    );
});

const BusinessActivityRowFields = memo(function BusinessActivityRowFields({
    row,
    descriptionLabel,
    removeLabel,
    onUpdate,
    onRemove,
    disabled,
}: {
    readonly row: BusinessActivityRow;
    readonly descriptionLabel: string;
    readonly removeLabel: string;
    readonly onUpdate: (key: string, description: string) => void;
    readonly onRemove: (key: string) => void;
    readonly disabled?: boolean;
}) {
    return (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <NkrTextarea
                characterLimit={StringType.Text1000}
                label={descriptionLabel}
                onChange={(event) => onUpdate(row.key, event.target.value)}
                showRequiredMark
                value={row.description}
            />
            <NkrRowRemoveButton
                disabled={disabled}
                label={removeLabel}
                onRemove={() => onRemove(row.key)}
            />
        </div>
    );
});

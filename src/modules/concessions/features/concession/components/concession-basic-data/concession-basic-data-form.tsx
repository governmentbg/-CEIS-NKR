"use client";

import { IconAsterisk } from "@tabler/icons-react";
import dynamic from "next/dynamic";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
    formatAmount,
    formatCoordinate,
    formatDate,
    formatDecimal,
    parseDecimalInput,
} from "@/building-blocks/application/format";
import {
    formValidationService,
    restrictNumericKeyDown,
    toFieldNameIssuePaths,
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
import {
    ConcessionLaw,
    isLotFormConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { concessionNameMaxLength } from "@/building-blocks/domain/concession-name-max-length";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { createUuid } from "@/building-blocks/domain/ids";
import type { JointConcedent } from "@/building-blocks/domain/joint-concedent";
import {
    countries,
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import type { Result } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { MigratedRecordEnrichmentSaveButton } from "@/components/common/migrated-record-enrichment-save-button";
import { NkrReadOnlyFieldValue } from "@/components/common/nkr-field-value";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { useFieldError } from "@/components/forms/form-error-context";
import { NkrCheckboxGroup } from "@/components/forms/nkr-checkbox-group";
import {
    NkrCpvPicker,
    NkrNutsPicker,
} from "@/components/forms/nkr-code-picker";
import {
    NkrCombobox,
    type NkrComboboxOption,
} from "@/components/forms/nkr-combobox";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrRowRemoveButton } from "@/components/forms/nkr-row-remove-button";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { cn } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import type { EnrichMigratedConcessionBasicDataFormInput } from "../../application/enrich-migrated-concession-basic-data/enrich-migrated-concession-basic-data.validation";
import type { UpdateConcessionBasicDataFormInput } from "../../application/update-concession-basic-data/update-concession-basic-data.validation";
import {
    AwardedParticipantRank,
    isValidAwardedParticipantRank,
} from "../../domain/awarded-participant-rank";
import { calculateContractEndsOn } from "../../domain/concession-contract-term";
import { ConcessionStatus } from "../../domain/concession-status";
import {
    ConcessionSubjectType,
    isLegacyConcessionSubjectType,
    ProcedureConcessionSubjectType,
} from "../../domain/concession-subject-type";
import type { ConcessionBasicData } from "../../infrastructure/models/concession-read-models";
import {
    awardedParticipantRankLabels,
    concessionConstructionSubTypeLabels,
    concessionServicesSubTypeLabels,
    concessionSubjectTypeLabels,
} from "./concession-basic-data-labels";

// Loaded client-side only: the MapTiler SDK touches `window` at import time and
// must never run during server rendering.
export const LocationMapPicker = dynamic(
    () =>
        import("@/components/map/location-map-picker").then(
            (module) => module.LocationMapPicker,
        ),
    { ssr: false },
);

const BOOLEAN_TRUE = "true";
const BOOLEAN_FALSE = "false";

// Draft is the only editable state; every other one explains itself, so the
// author is never left guessing why the fields are inert.
const lockHintKeywords: Record<ConcessionStatus, Keyword | null> = {
    [ConcessionStatus.Draft]: null,
    [ConcessionStatus.PendingPublication]:
        str.concessions.basicData.locked.pendingPublication,
    [ConcessionStatus.Open]: str.concessions.basicData.locked.open,
    [ConcessionStatus.Terminated]: str.concessions.basicData.locked.terminated,
    [ConcessionStatus.Deleted]: str.concessions.basicData.locked.deleted,
};

// A ЗПБ/ЗВ concession waits on its Формуляр, never on a notice.
export function basicDataLockHintKeyword(
    status: ConcessionStatus,
    law: ConcessionLaw,
): Keyword | null {
    if (
        status === ConcessionStatus.PendingPublication &&
        isLotFormConcessionLaw(law)
    ) {
        return str.concessions.basicData.locked.pendingLotFormProcessing;
    }

    return lockHintKeywords[status];
}

export const lawKeywords: Record<ConcessionLaw, Keyword> = {
    [ConcessionLaw.Zk]: str.concessions.law.zk,
    [ConcessionLaw.Zuchk]: str.concessions.law.zuchk,
    [ConcessionLaw.Zpb]: str.concessions.law.zpb,
    [ConcessionLaw.Zv]: str.concessions.law.zv,
};

const municipalityOptions: readonly NkrComboboxOption[] =
    municipalities.all.map((municipality) => ({
        value: municipality.id,
        label: municipality.name,
    }));

const countryOptions: readonly NkrComboboxOption[] = countries.all.map(
    (country) => ({
        value: country.id,
        label: country.name,
    }),
);

type GroupMemberRow = {
    readonly key: string;
    readonly name: string;
    readonly registrationData: string;
};

// A place row's key is the React list key alone: no notice reports a row-wise
// diff of places, so nothing has to pair a row with the one it replaced.
type PlaceRow = {
    readonly key: string;
    readonly municipality: string | null;
    readonly settlement: string | null;
    readonly nutsCode: string | null;
};

// A service and an activity row carry the register's own row key, not a
// render-only one: the amendment notice pairs «било» with «става» by it, so an
// edit has to come back with the key it went out with or it would read as a
// deletion plus an insertion (docs/adr/0013-concession-amendment-publication-forms.md).
type ServiceRow = {
    readonly key: string;
    readonly name: string;
    readonly cpvCode: string | null;
    readonly priceEur: string;
};

type EconomicActivityRow = {
    readonly key: string;
    readonly description: string;
};

type FormState = {
    readonly concessionName: string;
    readonly concedentName: string;
    readonly jointConcedents: readonly JointConcedent[];
    readonly concessionSubjectType: string | null;
    readonly constructionSubTypes: readonly string[];
    readonly servicesSubTypes: readonly string[];
    readonly subjectShortDescription: string;
    readonly mainCpvCode: string | null;
    readonly additionalCpvCodes: readonly string[];
    readonly worksVolume: string;
    readonly places: readonly PlaceRow[];
    readonly objectShortDescription: string;
    readonly concessionTerritory: string;
    readonly geoLat: string;
    readonly geoLng: string;
    readonly awardDecisionNumber: string;
    readonly awardDecisionDate: Date | null;
    readonly awardedParticipantRank: AwardedParticipantRank | null;
    readonly awardedParticipantRankOtherExplanation: string;
    readonly services: readonly ServiceRow[];
    readonly economicActivities: readonly EconomicActivityRow[];
    readonly estimatedValueEur: string;
    readonly investmentProgramAmountEur: string;
    readonly minimumConcessionRemunerationEur: string;
    readonly concessionPaymentsEur: string;
    readonly euFundedProject: string | null;
    readonly euProjectInformation: string;
    readonly concessionaireName: string;
    readonly concessionaireRegistrationData: string;
    readonly concessionaireNationality: string | null;
    readonly concessionaireIsGroup: string | null;
    readonly groupMembers: readonly GroupMemberRow[];
    readonly groupRepresentative: string;
    readonly contractValueEur: string;
    readonly contractSignedOn: Date | null;
    readonly contractStartsOn: Date | null;
    readonly contractDurationMonths: string;
};

function booleanToRadio(value: boolean | null): string | null {
    if (value === null) {
        return null;
    }
    return value ? BOOLEAN_TRUE : BOOLEAN_FALSE;
}

function emptyToNull(value: string): string | null {
    const text = value.trim();
    return text === "" ? null : text;
}

function resolveContractDurationMonthsHint(
    concession: ConcessionBasicData,
    t: ReturnType<typeof useTranslator>,
): string | undefined {
    if (concession.contractTermLimit) {
        return t(
            str.concessions.basicData.contractSection
                .contractDurationMonthsExtensionHint,
            {
                initial: concession.contractTermLimit.initialMonths,
                max: concession.contractTermLimit.maxMonths,
            },
        );
    }

    if (concession.isMigrated && !concession.isAmendment) {
        return undefined;
    }

    return t(
        str.concessions.basicData.contractSection.contractDurationMonthsHint,
    );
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

function initialState(
    concession: ConcessionBasicData,
    locale: CultureType,
): FormState {
    return {
        concessionName: concession.concessionName,
        concedentName: concession.concedentName,
        jointConcedents: concession.jointConcedents,
        concessionSubjectType: concession.concessionSubjectType,
        constructionSubTypes: concession.constructionSubTypes,
        servicesSubTypes: concession.servicesSubTypes,
        subjectShortDescription: concession.subjectShortDescription ?? "",
        mainCpvCode: concession.mainCpvCode,
        additionalCpvCodes: concession.additionalCpvCodes,
        worksVolume: concession.worksVolume ?? "",
        places: concession.placesOfPerformance.map((place, index) => ({
            key: `place-${index}`,
            municipality: place.municipality,
            settlement: place.settlement,
            nutsCode: place.nutsCode,
        })),
        objectShortDescription: concession.objectShortDescription ?? "",
        concessionTerritory: concession.concessionTerritory ?? "",
        geoLat: formatDecimal(concession.geoLat, locale),
        geoLng: formatDecimal(concession.geoLng, locale),
        awardDecisionNumber: concession.awardDecisionNumber ?? "",
        awardDecisionDate: concession.awardDecisionDate,
        awardedParticipantRank: concession.awardedParticipantRank,
        awardedParticipantRankOtherExplanation:
            concession.awardedParticipantRankOtherExplanation ?? "",
        services: concession.services.map((service) => ({
            key: service.key,
            name: service.name,
            cpvCode: service.cpvCode,
            priceEur: formatDecimal(service.priceEur, locale),
        })),
        economicActivities: concession.economicActivities.map((activity) => ({
            key: activity.key,
            description: activity.description,
        })),
        estimatedValueEur: formatDecimal(concession.estimatedValueEur, locale),
        investmentProgramAmountEur: formatDecimal(
            concession.investmentProgramAmountEur,
            locale,
        ),
        minimumConcessionRemunerationEur: formatDecimal(
            concession.minimumConcessionRemunerationEur,
            locale,
        ),
        concessionPaymentsEur: formatDecimal(
            concession.concessionPaymentsEur,
            locale,
        ),
        euFundedProject: booleanToRadio(concession.euFundedProject),
        euProjectInformation: concession.euProjectInformation ?? "",
        concessionaireName: concession.concessionaireName ?? "",
        concessionaireRegistrationData:
            concession.concessionaireRegistrationData ?? "",
        concessionaireNationality: concession.concessionaireNationality,
        concessionaireIsGroup: booleanToRadio(concession.concessionaireIsGroup),
        groupMembers: (concession.concessionaireGroupMembers ?? []).map(
            (member, index) => ({
                key: `member-${index}`,
                name: member.name,
                registrationData: member.registrationData,
            }),
        ),
        groupRepresentative: concession.concessionaireGroupRepresentative ?? "",
        contractValueEur: formatDecimal(concession.contractValueEur, locale),
        contractSignedOn: concession.contractSignedOn,
        contractStartsOn: concession.contractStartsOn,
        contractDurationMonths: formatDecimal(
            concession.contractDurationMonths,
            locale,
        ),
    };
}

function buildInput(
    concessionId: string,
    state: FormState,
    isSubjectEditable: boolean,
): UpdateConcessionBasicDataFormInput {
    const isGroup = state.concessionaireIsGroup === BOOLEAN_TRUE;

    return {
        concessionId,
        // Only a concession that chooses its subject, or a migrated ЗК one being
        // enriched, sends it; every other one derives it and would be refused one.
        subject: isSubjectEditable
            ? {
                  concessionSubjectType: toChosenSubjectType(
                      state.concessionSubjectType,
                  ),
                  constructionSubTypes: [...state.constructionSubTypes],
                  servicesSubTypes: [...state.servicesSubTypes],
              }
            : undefined,
        contractValueEur: parseDecimalInput(state.contractValueEur),
        contractSignedOn: state.contractSignedOn,
        contractStartsOn: state.contractStartsOn,
        contractDurationMonths: parseDecimalInput(state.contractDurationMonths),
        concessionName: state.concessionName,
        concedentName: state.concedentName,
        jointConcedentNames: state.jointConcedents.map((row) => ({ ...row })),
        subjectShortDescription: emptyToNull(state.subjectShortDescription),
        objectShortDescription: emptyToNull(state.objectShortDescription),
        concessionTerritory: emptyToNull(state.concessionTerritory),
        // A half-filled row is sent as it stands rather than dropped: the domain
        // names the incomplete part, which is what tells the author which row
        // still needs a NUTS code.
        placesOfPerformance: state.places.map((row) => ({
            settlement: row.settlement ?? "",
            municipality: row.municipality ?? "",
            nutsCode: row.nutsCode ?? "",
        })),
        geoLat: parseDecimalInput(state.geoLat),
        geoLng: parseDecimalInput(state.geoLng),
        awardDecisionNumber: emptyToNull(state.awardDecisionNumber),
        awardDecisionDate: state.awardDecisionDate,
        awardedParticipantRank: state.awardedParticipantRank,
        awardedParticipantRankOtherExplanation:
            state.awardedParticipantRank === AwardedParticipantRank.Other
                ? emptyToNull(state.awardedParticipantRankOtherExplanation)
                : null,
        mainCpvCode: state.mainCpvCode,
        additionalCpvCodes: [...state.additionalCpvCodes],
        estimatedValueEur: parseDecimalInput(state.estimatedValueEur),
        worksVolume: emptyToNull(state.worksVolume),
        services: state.services.map((row) => ({
            key: row.key,
            name: row.name,
            cpvCode: row.cpvCode ?? "",
            priceEur: parseDecimalInput(row.priceEur),
        })),
        economicActivities: state.economicActivities.map((row) => ({
            key: row.key,
            description: row.description,
        })),
        investmentProgramAmountEur: parseDecimalInput(
            state.investmentProgramAmountEur,
        ),
        minimumConcessionRemunerationEur: parseDecimalInput(
            state.minimumConcessionRemunerationEur,
        ),
        concessionPaymentsEur: parseDecimalInput(state.concessionPaymentsEur),
        euFundedProject:
            state.euFundedProject === null
                ? null
                : state.euFundedProject === BOOLEAN_TRUE,
        // The project text belongs to the affirmative answer alone, so switching
        // to "no" drops it rather than leaving a description of a project the
        // notice says does not exist.
        euProjectInformation:
            state.euFundedProject === BOOLEAN_TRUE
                ? emptyToNull(state.euProjectInformation)
                : null,
        concessionaireName: emptyToNull(state.concessionaireName),
        concessionaireRegistrationData: emptyToNull(
            state.concessionaireRegistrationData,
        ),
        concessionaireNationality: state.concessionaireNationality,
        concessionaireIsGroup:
            state.concessionaireIsGroup === null ? null : isGroup,
        concessionaireGroupMembers: isGroup
            ? state.groupMembers.map((row) => ({
                  name: row.name,
                  registrationData: row.registrationData,
              }))
            : null,
        concessionaireGroupRepresentative: isGroup
            ? emptyToNull(state.groupRepresentative)
            : null,
    };
}

function toChosenSubjectType(
    value: string | null,
): ProcedureConcessionSubjectType | null {
    return (
        Object.values(ProcedureConcessionSubjectType).find(
            (subjectType) => subjectType === value,
        ) ?? null
    );
}

export function ConcessionBasicDataForm({
    action,
    enrichAction,
    concession,
}: {
    readonly action: (
        input: UpdateConcessionBasicDataFormInput,
    ) => Promise<Result>;
    readonly enrichAction: (
        input: EnrichMigratedConcessionBasicDataFormInput,
    ) => Promise<Result>;
    readonly concession: ConcessionBasicData;
}) {
    const t = useTranslator();
    const locale = useLocale();
    const [state, setState] = useState<FormState>(() =>
        initialState(concession, locale),
    );
    const stateRef = useRef(state);
    const submittedStateRef = useRef<FormState | null>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const nextGroupMemberKey = useRef(
        (concession.concessionaireGroupMembers ?? []).length,
    );

    const concessionId = concession.id;
    const isEnrichment = concession.isAwaitingEnrichment;
    const isLocked =
        concession.status !== ConcessionStatus.Draft && !isEnrichment;
    const isSubjectEditable = isEnrichment
        ? concession.law === ConcessionLaw.Zk
        : concession.isSubjectChosen;
    const isSubjectLocked =
        concession.isSubjectLocked && !isEnrichment && !isLocked;
    const subjectLockedHintKeyword = concession.isAmendment
        ? str.concessions.basicData.subjectLockedAmendmentHint
        : str.concessions.basicData.subjectLockedHint;
    const isMigrated = concession.isMigrated;
    const lockHintKeyword = isEnrichment
        ? null
        : basicDataLockHintKeyword(concession.status, concession.law);
    const isLotFormConcession = isLotFormConcessionLaw(concession.law);
    const [isDirty, setIsDirty] = useState(false);

    const saveAction = useCallback(
        async (input: UpdateConcessionBasicDataFormInput) =>
            toFieldNameIssuePaths(await action(input)),
        [action],
    );

    const autosave = useAutosaveDraft<UpdateConcessionBasicDataFormInput>({
        action: saveAction,
        successMessage: str.concessions.basicData.saved,
    });
    const scheduleSave = autosave.scheduleSave;

    const enrichment = useFormAction<unknown>({
        action: async () => {
            submittedStateRef.current = stateRef.current;
            return toFieldNameIssuePaths(
                await enrichAction(
                    buildInput(
                        concessionId,
                        submittedStateRef.current,
                        isSubjectEditable,
                    ),
                ),
            );
        },
        successMessage: str.concessions.basicData.saved,
        // An edit made while the save was in flight is not in the saved
        // request, so it must keep the form dirty.
        onSuccessAction: () => {
            if (stateRef.current === submittedStateRef.current) {
                setIsDirty(false);
            }
        },
        onErrorAction: (enrichmentError) => {
            if (enrichmentError.issues?.length) {
                toast.error(t(str.common.migratedRecord.enrichment.saveFailed));
            }
        },
    });
    const isReadOnly = isLocked || enrichment.isPending;
    const error = isEnrichment ? enrichment.error : autosave.error;
    useRevealFirstInvalidField(
        formRef,
        enrichment.error,
        () => stateRef.current === submittedStateRef.current,
    );

    const unsavedChanges = useUnsavedChangesGuard({
        isDirty: isEnrichment && isDirty,
    });

    // Stable across renders: the latest state is read from a ref, never captured.
    // Handlers built on it keep a constant identity, so the memoized fields below
    // only re-render when their own value changes — a keystroke in one field does
    // not re-render the others (notably the settlement combobox and the map).
    // An enrichment is saved once, explicitly, so a change only marks the form
    // dirty; a draft autosaves.
    const commit = useCallback(
        (next: FormState) => {
            stateRef.current = next;
            setState(next);
            if (isEnrichment) {
                setIsDirty(true);
                return;
            }
            scheduleSave(buildInput(concessionId, next, isSubjectEditable));
        },
        [concessionId, isEnrichment, isSubjectEditable, scheduleSave],
    );

    const patch = useCallback(
        (fields: Partial<FormState>) =>
            commit({ ...stateRef.current, ...fields }),
        [commit],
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
            geoLat: setText("geoLat"),
            geoLng: setText("geoLng"),
            concessionaireName: setText("concessionaireName"),
            concessionaireRegistrationData: setText(
                "concessionaireRegistrationData",
            ),
            concessionaireNationality: setChoice("concessionaireNationality"),
            groupRepresentative: setText("groupRepresentative"),
            contractValueEur: setText("contractValueEur"),
            contractDurationMonths: setText("contractDurationMonths"),
            worksVolume: setText("worksVolume"),
            awardDecisionNumber: setText("awardDecisionNumber"),
            awardedParticipantRankOtherExplanation: setText(
                "awardedParticipantRankOtherExplanation",
            ),
            estimatedValueEur: setText("estimatedValueEur"),
            investmentProgramAmountEur: setText("investmentProgramAmountEur"),
            minimumConcessionRemunerationEur: setText(
                "minimumConcessionRemunerationEur",
            ),
            concessionPaymentsEur: setText("concessionPaymentsEur"),
            euProjectInformation: setText("euProjectInformation"),
            mainCpvCode: setChoice("mainCpvCode"),
        }),
        [setText, setChoice],
    );

    // Switching the subject drops the sub-types chosen under the other one.
    const setSubjectType = useCallback(
        (value: string) =>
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

    const setAdditionalCpvCodes = useCallback(
        (values: string[]) => patch({ additionalCpvCodes: values }),
        [patch],
    );
    const setAwardDecisionDate = useCallback(
        (value: Date | undefined) =>
            patch({ awardDecisionDate: value ?? null }),
        [patch],
    );
    const setAwardedParticipantRank = useCallback(
        (value: string) => {
            if (!isValidAwardedParticipantRank(value)) {
                return;
            }
            patch(
                value === AwardedParticipantRank.Other
                    ? { awardedParticipantRank: value }
                    : {
                          awardedParticipantRank: value,
                          awardedParticipantRankOtherExplanation: "",
                      },
            );
        },
        [patch],
    );
    // Leaving the EU-funded answer clears the project text, which the domain
    // would otherwise reject as a description of a project the notice denies.
    const setEuFundedProject = useCallback(
        (value: string) =>
            patch(
                value === BOOLEAN_TRUE
                    ? { euFundedProject: value }
                    : { euFundedProject: value, euProjectInformation: "" },
            ),
        [patch],
    );

    const addPlace = useCallback(() => {
        patch({
            places: [
                ...stateRef.current.places,
                {
                    key: createUuid(),
                    municipality: null,
                    settlement: null,
                    nutsCode: null,
                },
            ],
        });
    }, [patch]);

    const removePlace = useCallback(
        (key: string) =>
            patch({
                places: stateRef.current.places.filter(
                    (row) => row.key !== key,
                ),
            }),
        [patch],
    );

    const updateJointConcedentName = useCallback(
        (organizationId: string, concedentName: string) =>
            patch({
                jointConcedents: stateRef.current.jointConcedents.map((row) =>
                    row.organizationId === organizationId
                        ? { ...row, concedentName }
                        : row,
                ),
            }),
        [patch],
    );

    // Selecting a municipality invalidates the settlement, so it is cleared.
    const updatePlace = useCallback(
        (key: string, fields: Partial<Omit<PlaceRow, "key">>) =>
            patch({
                places: stateRef.current.places.map((row) =>
                    row.key === key ? { ...row, ...fields } : row,
                ),
            }),
        [patch],
    );

    const addService = useCallback(() => {
        patch({
            services: [
                ...stateRef.current.services,
                {
                    key: createUuid(),
                    name: "",
                    cpvCode: null,
                    priceEur: "",
                },
            ],
        });
    }, [patch]);

    const removeService = useCallback(
        (key: string) =>
            patch({
                services: stateRef.current.services.filter(
                    (row) => row.key !== key,
                ),
            }),
        [patch],
    );

    const updateService = useCallback(
        (key: string, fields: Partial<Omit<ServiceRow, "key">>) =>
            patch({
                services: stateRef.current.services.map((row) =>
                    row.key === key ? { ...row, ...fields } : row,
                ),
            }),
        [patch],
    );

    const addEconomicActivity = useCallback(() => {
        patch({
            economicActivities: [
                ...stateRef.current.economicActivities,
                { key: createUuid(), description: "" },
            ],
        });
    }, [patch]);

    const removeEconomicActivity = useCallback(
        (key: string) =>
            patch({
                economicActivities: stateRef.current.economicActivities.filter(
                    (row) => row.key !== key,
                ),
            }),
        [patch],
    );

    const updateEconomicActivity = useCallback(
        (key: string, description: string) =>
            patch({
                economicActivities: stateRef.current.economicActivities.map(
                    (row) => (row.key === key ? { ...row, description } : row),
                ),
            }),
        [patch],
    );
    // Leaving the group clears its members and representative, which the domain
    // would otherwise reject as data a non-group concessionaire may not carry.
    const setIsGroup = useCallback(
        (value: string) =>
            patch(
                value === BOOLEAN_TRUE
                    ? { concessionaireIsGroup: value }
                    : {
                          concessionaireIsGroup: value,
                          groupMembers: [],
                          groupRepresentative: "",
                      },
            ),
        [patch],
    );
    const setContractSignedOn = useCallback(
        (value: Date | undefined) => patch({ contractSignedOn: value ?? null }),
        [patch],
    );
    const setContractStartsOn = useCallback(
        (value: Date | undefined) => patch({ contractStartsOn: value ?? null }),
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

    const addGroupMember = useCallback(() => {
        const key = `member-${nextGroupMemberKey.current}`;
        nextGroupMemberKey.current += 1;
        patch({
            groupMembers: [
                ...stateRef.current.groupMembers,
                { key, name: "", registrationData: "" },
            ],
        });
    }, [patch]);

    const removeGroupMember = useCallback(
        (key: string) =>
            patch({
                groupMembers: stateRef.current.groupMembers.filter(
                    (row) => row.key !== key,
                ),
            }),
        [patch],
    );

    const updateGroupMember = useCallback(
        (key: string, field: "name" | "registrationData", value: string) =>
            patch({
                groupMembers: stateRef.current.groupMembers.map((row) =>
                    row.key === key ? { ...row, [field]: value } : row,
                ),
            }),
        [patch],
    );

    // Only the selected municipality's settlements are offered, keeping each
    // combobox list small instead of loading all ~5k settlements at once. Keyed
    // by municipality rather than by row, so two rows in the same municipality
    // share one list.
    const settlementOptionsByMunicipality = useMemo<
        ReadonlyMap<string, readonly NkrComboboxOption[]>
    >(
        () =>
            new Map(
                [
                    ...new Set(
                        state.places
                            .map((row) => row.municipality)
                            .filter((id): id is string => id !== null),
                    ),
                ].map((municipalityId) => [
                    municipalityId,
                    settlements
                        .getByMunicipalityId(municipalityId)
                        .map((settlement) => ({
                            value: settlement.id,
                            label: settlement.name,
                        })),
                ]),
            ),
        [state.places],
    );

    const yesNoOptions = useMemo(
        () => [
            { value: BOOLEAN_TRUE, label: t(str.concessions.basicData.yes) },
            { value: BOOLEAN_FALSE, label: t(str.concessions.basicData.no) },
        ],
        [t],
    );

    const subjectTypeOptions = useMemo(
        () =>
            Object.values(ProcedureConcessionSubjectType)
                .filter(
                    (value) =>
                        isMigrated || !isLegacyConcessionSubjectType(value),
                )
                .map((value) => ({
                    value,
                    label: t(concessionSubjectTypeLabels[value]),
                })),
        [isMigrated, t],
    );
    const awardedParticipantRankOptions = useMemo(
        () =>
            Object.values(AwardedParticipantRank)
                .filter(
                    (value) =>
                        isMigrated || value !== AwardedParticipantRank.Other,
                )
                .map((value) => ({
                    value,
                    label: t(awardedParticipantRankLabels[value]),
                })),
        [isMigrated, t],
    );
    const migratedOptionalFieldHint = isMigrated
        ? t(str.common.migratedRecord.optionalFieldHint)
        : undefined;
    const contractDurationMonthsHint = resolveContractDurationMonthsHint(
        concession,
        t,
    );
    const constructionSubTypeOptions = useMemo(
        () => toSubTypeOptions(concessionConstructionSubTypeLabels, t),
        [t],
    );
    const servicesSubTypeOptions = useMemo(
        () => toSubTypeOptions(concessionServicesSubTypeLabels, t),
        [t],
    );

    const isGroup = state.concessionaireIsGroup === BOOLEAN_TRUE;
    const searchPlaceholder = t(
        str.concessions.basicData.objectSection.searchPlaceholder,
    );
    const noResults = t(str.concessions.basicData.objectSection.noResults);
    const placeLabels = useMemo(
        () => ({
            municipality: t(
                str.concessions.basicData.objectSection.municipality,
            ),
            settlement: t(str.concessions.basicData.objectSection.settlement),
            nutsCode: t(str.concessions.basicData.objectSection.nutsCode),
            remove: t(str.concessions.basicData.objectSection.removePlace),
        }),
        [t],
    );
    const servicePriceBgnHints = useMemo(
        () =>
            new Map(
                concession.services.map((service) => [
                    service.key,
                    formatBgnAmountHint(service.priceBgn, locale, t),
                ]),
            ),
        [concession.services, locale, t],
    );
    const serviceLabels = useMemo(
        () => ({
            name: t(str.concessions.basicData.servicesSection.name),
            cpvCode: t(str.concessions.basicData.servicesSection.cpvCode),
            priceEur: t(str.concessions.basicData.servicesSection.priceEur),
            remove: t(str.concessions.basicData.servicesSection.removeService),
        }),
        [t],
    );
    const contractEndsOn = calculateContractEndsOn(
        state.contractStartsOn,
        parseDecimalInput(state.contractDurationMonths),
    );

    return (
        <NkrForm
            className="grid gap-8"
            error={error}
            noValidate
            onSubmit={isEnrichment ? enrichment.formProps.onSubmit : undefined}
            ref={formRef}
        >
            {lockHintKeyword && (
                <NkrMessage description={lockHintKeyword} variant="warning" />
            )}
            {/* Only a draft is editable — the Server Action enforces it, and a
                disabled fieldset mirrors that in the UI without every field
                having to opt in. */}
            <FieldSet className="grid gap-8" disabled={isReadOnly}>
                <FormSection
                    title={t(str.concessions.basicData.nameSection.title)}
                >
                    <MemoTextField
                        label={t(
                            str.concessions.basicData.nameSection
                                .concessionName,
                        )}
                        characterLimit={concessionNameMaxLength(
                            concession.isAboveEuropeanThreshold,
                        )}
                        multiline
                        name="concessionName"
                        onValueChange={setters.concessionName}
                        required
                        showRequiredMark
                        value={state.concessionName}
                    />
                    <MemoTextField
                        characterLimit={StringType.Text100}
                        label={t(
                            str.concessions.basicData.nameSection.concedentName,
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
                                str.concessions.basicData.nameSection
                                    .jointConcedentName,
                                { position: index + 1 },
                            )}
                            onUpdate={updateJointConcedentName}
                            row={row}
                        />
                    ))}
                    <NkrReadOnlyFieldValue
                        label={t(str.concessions.basicData.nameSection.law)}
                        value={t(lawKeywords[concession.law])}
                    />
                </FormSection>

                <FormSection
                    title={t(str.concessions.basicData.subjectSection.title)}
                >
                    {isSubjectEditable ? (
                        <>
                            {/* Above the European threshold the subject decides
                                the award notice's form, fixed from the moment
                                the notice exists; the hint names the way back. */}
                            {isSubjectLocked && (
                                <NkrMessage
                                    description={subjectLockedHintKeyword}
                                    variant="info"
                                />
                            )}
                            {/* An amendment keeps the subject its Lot ID
                                encodes; only the sub-types stay editable. */}
                            <MemoRadioGroup
                                disabled={
                                    isReadOnly ||
                                    isSubjectLocked ||
                                    concession.isAmendment
                                }
                                label={t(
                                    str.concessions.basicData.subjectSection
                                        .subjectType,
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
                                        str.concessions.basicData.subjectSection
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
                                        str.concessions.basicData.subjectSection
                                            .servicesSubTypes,
                                    )}
                                    name="servicesSubTypes"
                                    onValuesChange={setServicesSubTypes}
                                    options={servicesSubTypeOptions}
                                    showRequiredMark
                                    values={state.servicesSubTypes}
                                />
                            )}
                        </>
                    ) : (
                        <DerivedSubject concession={concession} />
                    )}
                    <MemoTextField
                        characterLimit={StringType.Text8000}
                        label={t(
                            str.concessions.basicData.subjectSection
                                .shortDescription,
                        )}
                        multiline
                        name="subjectShortDescription"
                        onValueChange={setters.subjectShortDescription}
                        showRequiredMark
                        value={state.subjectShortDescription}
                    />
                    <NkrCpvPicker
                        description={migratedOptionalFieldHint}
                        disabled={isReadOnly}
                        label={t(
                            str.concessions.basicData.subjectSection
                                .mainCpvCode,
                        )}
                        name="mainCpvCode"
                        onValueChange={setters.mainCpvCode}
                        showRequiredMark={!isMigrated}
                        value={state.mainCpvCode}
                    />
                    <NkrCpvPicker
                        disabled={isReadOnly}
                        label={t(
                            str.concessions.basicData.subjectSection
                                .additionalCpvCodes,
                        )}
                        multiple
                        name="additionalCpvCodes"
                        onValuesChange={setAdditionalCpvCodes}
                        values={state.additionalCpvCodes}
                    />
                    <MemoTextField
                        characterLimit={StringType.Text4000}
                        label={t(
                            str.concessions.basicData.subjectSection
                                .worksVolume,
                        )}
                        multiline
                        name="worksVolume"
                        onValueChange={setters.worksVolume}
                        value={state.worksVolume}
                    />
                </FormSection>

                <FormSection
                    title={t(str.concessions.basicData.objectSection.title)}
                >
                    <FieldSet>
                        <div className="flex items-center justify-between gap-4">
                            <FieldLegend
                                requiredLabel={t(str.core.field.required)}
                                showRequiredMark
                            >
                                {t(
                                    str.concessions.basicData.objectSection
                                        .places,
                                )}
                            </FieldLegend>
                            <Button
                                color="blue"
                                disabled={isReadOnly}
                                emphasis="secondary"
                                onClick={addPlace}
                                size="sm"
                                type="button"
                            >
                                {t(
                                    str.concessions.basicData.objectSection
                                        .addPlace,
                                )}
                            </Button>
                        </div>
                        <NkrMessage
                            description={
                                isLotFormConcession
                                    ? str.concessions.basicData.objectSection
                                          .placesLotFormHint
                                    : str.concessions.basicData.objectSection
                                          .placesHint
                            }
                        />
                        <div className="grid gap-3">
                            {state.places.map((row, index) => (
                                <PlaceRowFields
                                    disabled={isReadOnly}
                                    index={index}
                                    key={row.key}
                                    labels={placeLabels}
                                    noResultsText={noResults}
                                    onRemove={removePlace}
                                    onUpdate={updatePlace}
                                    placeholder={searchPlaceholder}
                                    row={row}
                                    settlementOptions={
                                        settlementOptionsByMunicipality.get(
                                            row.municipality ?? "",
                                        ) ?? emptyComboboxOptions
                                    }
                                />
                            ))}
                        </div>
                        <FieldIssue path="placesOfPerformance" />
                    </FieldSet>
                    <MemoTextField
                        characterLimit={StringType.Text8000}
                        label={t(
                            str.concessions.basicData.objectSection
                                .shortDescription,
                        )}
                        multiline
                        name="objectShortDescription"
                        onValueChange={setters.objectShortDescription}
                        showRequiredMark
                        value={state.objectShortDescription}
                    />
                    <MemoTextField
                        characterLimit={StringType.Text8000}
                        label={t(
                            str.concessions.basicData.objectSection
                                .concessionTerritory,
                        )}
                        multiline
                        name="concessionTerritory"
                        onValueChange={setters.concessionTerritory}
                        showRequiredMark
                        value={state.concessionTerritory}
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <MemoTextField
                            allowNegative
                            inputMode="decimal"
                            label={t(
                                str.concessions.basicData.objectSection.geoLat,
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
                                str.concessions.basicData.objectSection.geoLng,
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
                            str.concessions.basicData.objectSection
                                .mapMissingApiKey,
                        )}
                        onChangeAction={setCoordinates}
                        readOnly={isReadOnly}
                        searchPlaceholder={t(
                            str.concessions.basicData.objectSection
                                .mapSearchPlaceholder,
                        )}
                    />
                </FormSection>

                <FormSection
                    title={t(
                        str.concessions.basicData.awardDecisionSection.title,
                    )}
                >
                    <div className="grid gap-4 sm:grid-cols-2">
                        <MemoTextField
                            characterLimit={StringType.Text100}
                            label={t(
                                str.concessions.basicData.awardDecisionSection
                                    .number,
                            )}
                            name="awardDecisionNumber"
                            onValueChange={setters.awardDecisionNumber}
                            showRequiredMark
                            value={state.awardDecisionNumber}
                        />
                        <NkrDatePicker
                            disabled={isReadOnly}
                            label={
                                str.concessions.basicData.awardDecisionSection
                                    .date
                            }
                            name="awardDecisionDate"
                            onValueChange={setAwardDecisionDate}
                            showRequiredMark
                            value={state.awardDecisionDate}
                        />
                    </div>
                    <MemoRadioGroup
                        disabled={isReadOnly}
                        label={t(
                            str.concessions.basicData.awardDecisionSection
                                .awardedParticipantRank,
                        )}
                        name="awardedParticipantRank"
                        onValueChange={setAwardedParticipantRank}
                        options={awardedParticipantRankOptions}
                        showRequiredMark={
                            concession.isAwardedParticipantRankRequired
                        }
                        value={state.awardedParticipantRank}
                    />
                    {state.awardedParticipantRank ===
                        AwardedParticipantRank.Other && (
                        <MemoTextField
                            characterLimit={StringType.Text500}
                            label={t(
                                str.concessions.basicData.awardDecisionSection
                                    .awardedParticipantRankOtherExplanation,
                            )}
                            multiline
                            name="awardedParticipantRankOtherExplanation"
                            onValueChange={
                                setters.awardedParticipantRankOtherExplanation
                            }
                            showRequiredMark
                            value={state.awardedParticipantRankOtherExplanation}
                        />
                    )}
                </FormSection>

                <FormSection
                    title={t(str.concessions.basicData.servicesSection.title)}
                >
                    <NkrMessage
                        description={
                            isLotFormConcession
                                ? str.concessions.basicData.servicesSection
                                      .lotFormHint
                                : str.concessions.basicData.servicesSection.hint
                        }
                    />
                    <div className="flex justify-end">
                        <Button
                            color="blue"
                            disabled={isReadOnly}
                            emphasis="secondary"
                            onClick={addService}
                            size="sm"
                            type="button"
                        >
                            {t(
                                str.concessions.basicData.servicesSection
                                    .addService,
                            )}
                        </Button>
                    </div>
                    <div className="grid gap-3">
                        {state.services.map((row, index) => (
                            <ServiceRowFields
                                disabled={isReadOnly}
                                index={index}
                                key={row.key}
                                labels={serviceLabels}
                                onRemove={removeService}
                                onUpdate={updateService}
                                priceBgnHint={servicePriceBgnHints.get(row.key)}
                                row={row}
                            />
                        ))}
                    </div>
                    <FieldIssue path="services" />
                </FormSection>

                <FormSection
                    showRequiredMark
                    title={t(
                        str.concessions.basicData.economicActivitiesSection
                            .title,
                    )}
                >
                    <NkrMessage
                        description={
                            isLotFormConcession
                                ? str.concessions.basicData
                                      .economicActivitiesSection.lotFormHint
                                : str.concessions.basicData
                                      .economicActivitiesSection.hint
                        }
                    />
                    <div className="flex justify-end">
                        <Button
                            color="blue"
                            disabled={isReadOnly}
                            emphasis="secondary"
                            onClick={addEconomicActivity}
                            size="sm"
                            type="button"
                        >
                            {t(
                                str.concessions.basicData
                                    .economicActivitiesSection.addActivity,
                            )}
                        </Button>
                    </div>
                    <div className="grid gap-3">
                        {state.economicActivities.map((row, index) => (
                            <EconomicActivityRowFields
                                disabled={isReadOnly}
                                descriptionLabel={t(
                                    str.concessions.basicData
                                        .economicActivitiesSection.description,
                                )}
                                index={index}
                                key={row.key}
                                onRemove={removeEconomicActivity}
                                onUpdate={updateEconomicActivity}
                                removeLabel={t(
                                    str.concessions.basicData
                                        .economicActivitiesSection
                                        .removeActivity,
                                )}
                                row={row}
                            />
                        ))}
                    </div>
                    <FieldIssue path="economicActivities" />
                </FormSection>

                <FormSection
                    title={t(str.concessions.basicData.euFundingSection.title)}
                >
                    <MemoRadioGroup
                        description={migratedOptionalFieldHint}
                        disabled={isReadOnly}
                        label={t(
                            str.concessions.basicData.euFundingSection
                                .euFundedProject,
                        )}
                        name="euFundedProject"
                        onValueChange={setEuFundedProject}
                        options={yesNoOptions}
                        showRequiredMark={!isMigrated}
                        value={state.euFundedProject}
                    />
                    {state.euFundedProject === BOOLEAN_TRUE && (
                        <MemoTextField
                            characterLimit={StringType.Text4000}
                            label={t(
                                str.concessions.basicData.euFundingSection
                                    .euProjectInformation,
                            )}
                            multiline
                            name="euProjectInformation"
                            onValueChange={setters.euProjectInformation}
                            showRequiredMark
                            value={state.euProjectInformation}
                        />
                    )}
                </FormSection>

                <FormSection
                    title={t(
                        str.concessions.basicData.concessionaireSection.title,
                    )}
                >
                    <AlignedFieldRow columns={3}>
                        <MemoTextField
                            characterLimit={StringType.Text250}
                            label={t(
                                str.concessions.basicData.concessionaireSection
                                    .name,
                            )}
                            name="concessionaireName"
                            onValueChange={setters.concessionaireName}
                            showRequiredMark
                            value={state.concessionaireName}
                        />
                        <MemoTextField
                            characterLimit={StringType.Text250}
                            label={t(
                                str.concessions.basicData.concessionaireSection
                                    .registrationData,
                            )}
                            name="concessionaireRegistrationData"
                            onValueChange={
                                setters.concessionaireRegistrationData
                            }
                            showRequiredMark
                            value={state.concessionaireRegistrationData}
                        />
                        <LocationCombobox
                            disabled={isReadOnly}
                            label={t(
                                str.concessions.basicData.concessionaireSection
                                    .nationality,
                            )}
                            name="concessionaireNationality"
                            noResultsText={noResults}
                            onChange={setters.concessionaireNationality}
                            options={countryOptions}
                            placeholder={searchPlaceholder}
                            value={state.concessionaireNationality}
                        />
                    </AlignedFieldRow>
                    <MemoRadioGroup
                        disabled={isReadOnly}
                        label={t(
                            str.concessions.basicData.concessionaireSection
                                .isGroup,
                        )}
                        name="concessionaireIsGroup"
                        onValueChange={setIsGroup}
                        options={yesNoOptions}
                        value={state.concessionaireIsGroup}
                    />
                    {isGroup && (
                        <FieldSet>
                            <div className="flex items-center justify-between gap-4">
                                <FieldLegend
                                    requiredLabel={t(str.core.field.required)}
                                    showRequiredMark
                                >
                                    {t(
                                        str.concessions.basicData
                                            .concessionaireSection.groupMembers,
                                    )}
                                </FieldLegend>
                                <Button
                                    color="blue"
                                    disabled={isReadOnly}
                                    emphasis="secondary"
                                    onClick={addGroupMember}
                                    size="sm"
                                    type="button"
                                >
                                    {t(
                                        str.concessions.basicData
                                            .concessionaireSection
                                            .addGroupMember,
                                    )}
                                </Button>
                            </div>
                            <div className="grid gap-3">
                                {state.groupMembers.map((row, index) => (
                                    <GroupMemberRowFields
                                        disabled={isReadOnly}
                                        index={index}
                                        key={row.key}
                                        nameLabel={t(
                                            str.concessions.basicData
                                                .concessionaireSection
                                                .groupMemberName,
                                        )}
                                        onRemove={removeGroupMember}
                                        onUpdate={updateGroupMember}
                                        registrationDataLabel={t(
                                            str.concessions.basicData
                                                .concessionaireSection
                                                .groupMemberRegistrationData,
                                        )}
                                        removeLabel={t(
                                            str.concessions.basicData
                                                .concessionaireSection
                                                .removeGroupMember,
                                        )}
                                        row={row}
                                    />
                                ))}
                            </div>
                            <FieldIssue path="concessionaireGroupMembers" />
                            <div className="sm:w-1/2">
                                <MemoTextField
                                    label={t(
                                        str.concessions.basicData
                                            .concessionaireSection
                                            .groupRepresentative,
                                    )}
                                    name="concessionaireGroupRepresentative"
                                    onValueChange={setters.groupRepresentative}
                                    value={state.groupRepresentative}
                                />
                            </div>
                        </FieldSet>
                    )}
                </FormSection>

                <FormSection
                    title={t(str.concessions.basicData.contractSection.title)}
                >
                    <AlignedFieldRow>
                        <MemoTextField
                            description={formatBgnAmountHint(
                                concession.contractValueBgn,
                                locale,
                                t,
                            )}
                            inputMode="decimal"
                            label={t(
                                str.concessions.basicData.contractSection
                                    .contractValueEur,
                            )}
                            name="contractValueEur"
                            onValueChange={setters.contractValueEur}
                            showRequiredMark
                            type="text"
                            value={state.contractValueEur}
                        />
                        <MemoTextField
                            description={[
                                contractDurationMonthsHint,
                                migratedOptionalFieldHint,
                            ]
                                .filter(Boolean)
                                .join(" ")}
                            inputMode="numeric"
                            label={t(
                                str.concessions.basicData.contractSection
                                    .contractDurationMonths,
                            )}
                            name="contractDurationMonths"
                            onValueChange={setters.contractDurationMonths}
                            showRequiredMark={!isMigrated}
                            type="text"
                            value={state.contractDurationMonths}
                        />
                    </AlignedFieldRow>
                    <AlignedFieldRow>
                        <NkrDatePicker
                            disabled={isReadOnly}
                            label={
                                str.concessions.basicData.contractSection
                                    .contractSignedOn
                            }
                            name="contractSignedOn"
                            onValueChange={setContractSignedOn}
                            showRequiredMark
                            value={state.contractSignedOn}
                        />
                        <NkrDatePicker
                            disabled={isReadOnly}
                            label={
                                str.concessions.basicData.contractSection
                                    .contractStartsOn
                            }
                            name="contractStartsOn"
                            onValueChange={setContractStartsOn}
                            value={state.contractStartsOn}
                        />
                    </AlignedFieldRow>
                    {/* Derived from the start date and the term, never stored,
                        so it can never disagree with them. */}
                    <NkrReadOnlyFieldValue
                        label={t(
                            str.concessions.basicData.contractSection
                                .contractEndsOn,
                        )}
                        value={formatDate(contractEndsOn)}
                    />
                    <AlignedFieldRow>
                        <MemoTextField
                            description={formatBgnAmountHint(
                                concession.estimatedValueBgn,
                                locale,
                                t,
                            )}
                            inputMode="decimal"
                            label={t(
                                str.concessions.basicData.contractSection
                                    .estimatedValueEur,
                            )}
                            name="estimatedValueEur"
                            onValueChange={setters.estimatedValueEur}
                            showRequiredMark
                            type="text"
                            value={state.estimatedValueEur}
                        />
                        <MemoTextField
                            description={formatBgnAmountHint(
                                concession.investmentProgramAmountBgn,
                                locale,
                                t,
                            )}
                            inputMode="decimal"
                            label={t(
                                str.concessions.basicData.contractSection
                                    .investmentProgramAmountEur,
                            )}
                            name="investmentProgramAmountEur"
                            onValueChange={setters.investmentProgramAmountEur}
                            type="text"
                            value={state.investmentProgramAmountEur}
                        />
                    </AlignedFieldRow>
                    <AlignedFieldRow>
                        <MemoTextField
                            description={formatBgnAmountHint(
                                concession.minimumConcessionRemunerationBgn,
                                locale,
                                t,
                            )}
                            inputMode="decimal"
                            label={t(
                                str.concessions.basicData.contractSection
                                    .minimumConcessionRemunerationEur,
                            )}
                            name="minimumConcessionRemunerationEur"
                            onValueChange={
                                setters.minimumConcessionRemunerationEur
                            }
                            type="text"
                            value={state.minimumConcessionRemunerationEur}
                        />
                        <MemoTextField
                            description={formatBgnAmountHint(
                                concession.concessionPaymentsBgn,
                                locale,
                                t,
                            )}
                            inputMode="decimal"
                            label={t(
                                str.concessions.basicData.contractSection
                                    .concessionPaymentsEur,
                            )}
                            name="concessionPaymentsEur"
                            onValueChange={setters.concessionPaymentsEur}
                            type="text"
                            value={state.concessionPaymentsEur}
                        />
                    </AlignedFieldRow>
                </FormSection>
            </FieldSet>
            {isEnrichment && (
                <div className="flex justify-end">
                    <MigratedRecordEnrichmentSaveButton
                        confirmDescription={
                            str.common.migratedRecord.enrichment
                                .confirmConcessionDescription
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

// Derived from the law or copied from the procedure — never a choice, so it is
// shown rather than offered.
export function DerivedSubject({
    concession,
}: {
    readonly concession: ConcessionBasicData;
}) {
    const t = useTranslator();
    const subjectType = concession.concessionSubjectType;

    return (
        <>
            <NkrReadOnlyFieldValue
                label={t(str.concessions.basicData.subjectSection.subjectType)}
                value={
                    subjectType !== null
                        ? t(concessionSubjectTypeLabels[subjectType])
                        : ""
                }
            />
            {subjectType === ConcessionSubjectType.Construction && (
                <NkrReadOnlyFieldValue
                    label={t(
                        str.concessions.basicData.subjectSection
                            .constructionSubTypes,
                    )}
                    value={formatSubTypes(
                        concession.constructionSubTypes,
                        concessionConstructionSubTypeLabels,
                        t,
                    )}
                />
            )}
            {subjectType === ConcessionSubjectType.Services && (
                <NkrReadOnlyFieldValue
                    label={t(
                        str.concessions.basicData.subjectSection
                            .servicesSubTypes,
                    )}
                    value={formatSubTypes(
                        concession.servicesSubTypes,
                        concessionServicesSubTypeLabels,
                        t,
                    )}
                />
            )}
        </>
    );
}

function toSubTypeOptions(
    labels: Record<string, Keyword>,
    t: (keyword: Keyword) => string,
): { value: string; label: string }[] {
    return Object.entries(labels).map(([value, keyword]) => ({
        value,
        label: t(keyword),
    }));
}

function formatSubTypes(
    values: readonly string[],
    keywords: Record<string, Keyword>,
    t: (keyword: Keyword) => string,
): string {
    return values
        .map((value) => {
            const keyword = keywords[value];
            return keyword ? t(keyword) : value;
        })
        .join(", ");
}

export function FormSection({
    title,
    showRequiredMark = false,
    children,
}: {
    readonly title: string;
    readonly showRequiredMark?: boolean;
    readonly children: React.ReactNode;
}) {
    return (
        <section className="grid grid-cols-[minmax(0,1fr)] gap-y-6 gap-x-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 flex-wrap">
                <h2 className="font-bold">
                    {title}
                    {showRequiredMark && <SectionRequiredMark />}
                </h2>
            </div>
            {children}
        </section>
    );
}

const alignedFieldRowColumns = {
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-3",
} as const;

// A label that wraps onto more lines than its neighbour's would push its own
// control lower. Each field lends its label, control and message rows to the
// row's shared tracks instead, so the controls line up whatever the labels do.
function AlignedFieldRow({
    columns = 2,
    children,
}: {
    readonly columns?: keyof typeof alignedFieldRowColumns;
    readonly children: React.ReactNode;
}) {
    return (
        <div
            className={cn(
                "grid gap-4 sm:gap-y-0 sm:*:row-span-4 sm:*:grid sm:*:grid-rows-subgrid sm:**:data-[slot=field-label]:self-end",
                alignedFieldRowColumns[columns],
            )}
        >
            {children}
        </div>
    );
}

function SectionRequiredMark() {
    const t = useTranslator();

    return (
        <>
            <span className="sr-only"> {t(str.core.field.required)}</span>
            <IconAsterisk
                aria-hidden="true"
                className="ms-1 inline size-3.5 align-middle text-destructive"
                stroke={3}
            />
        </>
    );
}

// The list-level errors carry a path that matches no rendered input, and the
// toast is suppressed whenever validation issues exist — so they must be
// surfaced here or the failure is silent.
function FieldIssue({ path }: { readonly path: string }) {
    const t = useTranslator();
    const error = useFieldError();
    const message = formValidationService.getFieldValidationError(
        error,
        path,
        t,
    );

    if (!message) {
        return null;
    }

    return <FieldError>{message}</FieldError>;
}

// Memoized text/number/textarea field with a value-only change callback. The
// callback identity is stable (see `setters`), so a keystroke in one field does
// not re-render the others. The required mark states what the publication gate
// will demand, so each call site declares it rather than every field claiming
// to be mandatory.
export const MemoTextField = memo(function MemoTextField({
    multiline = false,
    label,
    description,
    name,
    type,
    inputMode,
    step,
    required,
    showRequiredMark = false,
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
                showRequiredMark={showRequiredMark}
                characterLimit={characterLimit}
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
            showRequiredMark={showRequiredMark}
            characterLimit={characterLimit}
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
    description,
    name,
    options,
    value,
    onValueChange,
    disabled,
    showRequiredMark,
}: {
    readonly label: string;
    readonly description?: string;
    readonly name: string;
    readonly options: ReadonlyArray<{ value: string; label: React.ReactNode }>;
    readonly value: string | null;
    readonly onValueChange: (value: string) => void;
    readonly disabled?: boolean;
    readonly showRequiredMark?: boolean;
}) {
    return (
        <NkrRadioGroup
            description={description}
            disabled={disabled}
            label={label}
            name={name}
            onValueChange={onValueChange}
            options={options}
            showRequiredMark={showRequiredMark}
            value={value}
        />
    );
});

// Id-based wrapper over `NkrCombobox`: base-ui is controlled by the selected
// option object, but the form only tracks ids, so it translates both ways.
// Marked required by default because every row usage (places, services) states
// a column the row may not leave blank; a standalone optional field opts out.
const LocationCombobox = memo(function LocationCombobox({
    name,
    label,
    placeholder,
    options,
    value,
    onChange,
    disabled,
    noResultsText,
    showRequiredMark = true,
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

const emptyComboboxOptions: readonly NkrComboboxOption[] = [];

const PlaceRowFields = memo(function PlaceRowFields({
    row,
    index,
    labels,
    settlementOptions,
    placeholder,
    noResultsText,
    onUpdate,
    onRemove,
    disabled,
}: {
    readonly row: PlaceRow;
    readonly index: number;
    readonly labels: {
        readonly municipality: string;
        readonly settlement: string;
        readonly nutsCode: string;
        readonly remove: string;
    };
    readonly settlementOptions: readonly NkrComboboxOption[];
    readonly placeholder: string;
    readonly noResultsText: string;
    readonly onUpdate: (
        key: string,
        fields: Partial<Omit<PlaceRow, "key">>,
    ) => void;
    readonly onRemove: (key: string) => void;
    readonly disabled?: boolean;
}) {
    return (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start">
            <LocationCombobox
                disabled={disabled}
                label={labels.municipality}
                name={`placesOfPerformance.${index}.municipality`}
                noResultsText={noResultsText}
                onChange={(value) =>
                    onUpdate(row.key, {
                        municipality: value,
                        settlement: null,
                    })
                }
                options={municipalityOptions}
                placeholder={placeholder}
                value={row.municipality}
            />
            <LocationCombobox
                disabled={disabled || !row.municipality}
                label={labels.settlement}
                name={`placesOfPerformance.${index}.settlement`}
                noResultsText={noResultsText}
                onChange={(value) => onUpdate(row.key, { settlement: value })}
                options={settlementOptions}
                placeholder={placeholder}
                value={row.settlement}
            />
            <NkrNutsPicker
                disabled={disabled}
                label={labels.nutsCode}
                name={`placesOfPerformance.${index}.nutsCode`}
                onValueChange={(value) =>
                    onUpdate(row.key, { nutsCode: value })
                }
                showRequiredMark
                value={row.nutsCode}
            />
            <NkrRowRemoveButton
                disabled={disabled}
                label={labels.remove}
                onRemove={() => onRemove(row.key)}
            />
        </div>
    );
});

const ServiceRowFields = memo(function ServiceRowFields({
    row,
    index,
    labels,
    onUpdate,
    onRemove,
    disabled,
    priceBgnHint,
}: {
    readonly row: ServiceRow;
    readonly index: number;
    readonly labels: {
        readonly name: string;
        readonly cpvCode: string;
        readonly priceEur: string;
        readonly remove: string;
    };
    readonly onUpdate: (
        key: string,
        fields: Partial<Omit<ServiceRow, "key">>,
    ) => void;
    readonly onRemove: (key: string) => void;
    readonly disabled?: boolean;
    readonly priceBgnHint?: string;
}) {
    return (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,10rem)_auto] sm:items-start">
            <NkrTextInput
                characterLimit={StringType.Text500}
                label={labels.name}
                name={`services.${index}.name`}
                onChange={(event) =>
                    onUpdate(row.key, { name: event.target.value })
                }
                showRequiredMark
                value={row.name}
            />
            <NkrCpvPicker
                disabled={disabled}
                label={labels.cpvCode}
                name={`services.${index}.cpvCode`}
                onValueChange={(value) => onUpdate(row.key, { cpvCode: value })}
                showRequiredMark
                value={row.cpvCode}
            />
            <NkrTextInput
                description={priceBgnHint}
                inputMode="decimal"
                label={labels.priceEur}
                name={`services.${index}.priceEur`}
                onChange={(event) =>
                    onUpdate(row.key, { priceEur: event.target.value })
                }
                onKeyDown={(event) =>
                    restrictNumericKeyDown(event, { allowDecimal: true })
                }
                showRequiredMark
                type="text"
                value={row.priceEur}
            />
            <NkrRowRemoveButton
                disabled={disabled}
                label={labels.remove}
                onRemove={() => onRemove(row.key)}
            />
        </div>
    );
});

const EconomicActivityRowFields = memo(function EconomicActivityRowFields({
    row,
    index,
    descriptionLabel,
    removeLabel,
    onUpdate,
    onRemove,
    disabled,
}: {
    readonly row: EconomicActivityRow;
    readonly index: number;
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
                name={`economicActivities.${index}.description`}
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

const GroupMemberRowFields = memo(function GroupMemberRowFields({
    row,
    index,
    nameLabel,
    registrationDataLabel,
    removeLabel,
    onUpdate,
    onRemove,
    disabled,
}: {
    readonly row: GroupMemberRow;
    readonly index: number;
    readonly nameLabel: string;
    readonly registrationDataLabel: string;
    readonly removeLabel: string;
    readonly onUpdate: (
        key: string,
        field: "name" | "registrationData",
        value: string,
    ) => void;
    readonly onRemove: (key: string) => void;
    readonly disabled?: boolean;
}) {
    return (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start">
            <NkrTextInput
                characterLimit={StringType.Text250}
                label={nameLabel}
                name={`concessionaireGroupMembers.${index}.name`}
                onChange={(event) =>
                    onUpdate(row.key, "name", event.target.value)
                }
                showRequiredMark
                value={row.name}
            />
            <NkrTextInput
                characterLimit={StringType.Text250}
                label={registrationDataLabel}
                name={`concessionaireGroupMembers.${index}.registrationData`}
                onChange={(event) =>
                    onUpdate(row.key, "registrationData", event.target.value)
                }
                showRequiredMark
                value={row.registrationData}
            />
            <NkrRowRemoveButton
                disabled={disabled}
                label={removeLabel}
                onRemove={() => onRemove(row.key)}
            />
        </div>
    );
});

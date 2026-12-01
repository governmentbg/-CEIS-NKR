"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
    formatCoordinate,
    formatDecimal,
    parseDecimalInput,
} from "@/building-blocks/application/format";
import {
    toFieldNameIssuePaths,
    useAutosaveDraft,
    useFormAction,
    useRevealFirstInvalidField,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { concessionNameMaxLength } from "@/building-blocks/domain/concession-name-max-length";
import type { Result } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { MigratedRecordEnrichmentSaveButton } from "@/components/common/migrated-record-enrichment-save-button";
import { NkrReadOnlyFieldValue } from "@/components/common/nkr-field-value";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { FieldSet } from "@/components/ui/field";
import type { EnrichMigratedSpecialLawConcessionBasicDataFormInput } from "../../application/enrich-migrated-special-law-concession-basic-data/enrich-migrated-special-law-concession-basic-data.validation";
import type { UpdateSpecialLawConcessionBasicDataFormInput } from "../../application/update-special-law-concession-basic-data/update-special-law-concession-basic-data.validation";
import { ConcessionStatus } from "../../domain/concession-status";
import type { ConcessionBasicData } from "../../infrastructure/models/concession-read-models";
import {
    basicDataLockHintKeyword,
    DerivedSubject,
    FormSection,
    LocationMapPicker,
    lawKeywords,
    MemoTextField,
} from "./concession-basic-data-form";

type FormState = {
    readonly concessionName: string;
    readonly concedentName: string;
    readonly geoLat: string;
    readonly geoLng: string;
};

function buildInput(
    concessionId: string,
    state: FormState,
): UpdateSpecialLawConcessionBasicDataFormInput {
    return {
        concessionId,
        concessionName: state.concessionName,
        concedentName: state.concedentName,
        geoLat: parseDecimalInput(state.geoLat),
        geoLng: parseDecimalInput(state.geoLng),
    };
}

// Under ЗУЧК, ЗПБ and ЗВ the publication form of the law holds the
// concession's data, so the register asks only for what it needs itself: the
// name and the point on the map
// (docs/adr/0037-special-law-concession-basic-data-reduction.md). A migrated
// ЗУЧК one awaiting enrichment is saved once, explicitly, instead of
// autosaving; a ЗПБ or ЗВ one is enriched in its working copy and is shown
// read-only here.
export function SpecialLawConcessionBasicDataForm({
    action,
    concession,
    enrichAction,
}: {
    readonly action: (
        input: UpdateSpecialLawConcessionBasicDataFormInput,
    ) => Promise<Result>;
    readonly concession: ConcessionBasicData;
    readonly enrichAction: (
        input: EnrichMigratedSpecialLawConcessionBasicDataFormInput,
    ) => Promise<Result>;
}) {
    const t = useTranslator();
    const locale = useLocale();
    const [state, setState] = useState<FormState>(() => ({
        concessionName: concession.concessionName,
        concedentName: concession.concedentName,
        geoLat: formatDecimal(concession.geoLat, locale),
        geoLng: formatDecimal(concession.geoLng, locale),
    }));
    const stateRef = useRef(state);
    const submittedStateRef = useRef<FormState | null>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const [isDirty, setIsDirty] = useState(false);

    const concessionId = concession.id;
    const isEnrichment =
        concession.isAwaitingEnrichment &&
        !concession.isEnrichedThroughWorkingCopy;
    const isLocked =
        concession.status !== ConcessionStatus.Draft && !isEnrichment;
    const lockHintKeyword = concession.isAwaitingEnrichment
        ? null
        : basicDataLockHintKeyword(concession.status, concession.law);

    const saveAction = useCallback(
        async (input: UpdateSpecialLawConcessionBasicDataFormInput) =>
            toFieldNameIssuePaths(await action(input)),
        [action],
    );
    const autosave =
        useAutosaveDraft<UpdateSpecialLawConcessionBasicDataFormInput>({
            action: saveAction,
            successMessage: str.concessions.basicData.saved,
        });
    const scheduleSave = autosave.scheduleSave;

    const enrichment = useFormAction<unknown>({
        action: async () => {
            submittedStateRef.current = stateRef.current;
            return toFieldNameIssuePaths(
                await enrichAction(
                    buildInput(concessionId, submittedStateRef.current),
                ),
            );
        },
        successMessage: str.concessions.basicData.saved,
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

    const patch = useCallback(
        (fields: Partial<FormState>) => {
            const next = { ...stateRef.current, ...fields };
            stateRef.current = next;
            setState(next);
            if (isEnrichment) {
                setIsDirty(true);
                return;
            }
            scheduleSave(buildInput(concessionId, next));
        },
        [concessionId, isEnrichment, scheduleSave],
    );

    const setters = useMemo(
        () => ({
            concessionName: (value: string) => patch({ concessionName: value }),
            concedentName: (value: string) => patch({ concedentName: value }),
            geoLat: (value: string) => patch({ geoLat: value }),
            geoLng: (value: string) => patch({ geoLng: value }),
        }),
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
            <FieldSet className="grid gap-8" disabled={isReadOnly}>
                <FormSection
                    title={t(str.concessions.basicData.nameSection.title)}
                >
                    <MemoTextField
                        characterLimit={concessionNameMaxLength(
                            concession.isAboveEuropeanThreshold,
                        )}
                        label={t(
                            str.concessions.basicData.nameSection
                                .concessionName,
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
                    <NkrReadOnlyFieldValue
                        label={t(str.concessions.basicData.nameSection.law)}
                        value={t(lawKeywords[concession.law])}
                    />
                </FormSection>

                <FormSection
                    title={t(str.concessions.basicData.subjectSection.title)}
                >
                    <DerivedSubject concession={concession} />
                </FormSection>

                <FormSection
                    title={t(str.concessions.basicData.objectSection.title)}
                >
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

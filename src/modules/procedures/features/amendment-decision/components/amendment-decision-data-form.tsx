"use client";

import { useCallback, useMemo, useState } from "react";

import {
    formValidationService,
    toFieldNameIssuePaths,
    useConfirmedSubmit,
    useFormAction,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { StringType } from "@/building-blocks/domain/string-type";
import { NkrReadOnlyFieldValue } from "@/components/common/nkr-field-value";
import { useFieldError } from "@/components/forms/form-error-context";
import { NkrCheckboxGroup } from "@/components/forms/nkr-checkbox-group";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrRowRemoveButton } from "@/components/forms/nkr-row-remove-button";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { DecisionDataResetConfirmationDialog } from "../../../components/decision-data-reset-confirmation-dialog";
import type { AmendmentDecisionView } from "../application/get-amendment-decision-view/get-amendment-decision-view";
import { updateAmendmentDecisionDataAction } from "../application/update-amendment-decision-data/update-amendment-decision-data.action";
import type { UpdateAmendmentDecisionDataFormInput } from "../application/update-amendment-decision-data/update-amendment-decision-data.validation";
import {
    AmendmentDecisionLegalBasis,
    isValidAmendmentDecisionLegalBasis,
} from "../domain/amendment-decision-legal-basis";
import { AmendmentDecisionStatus } from "../domain/amendment-decision-status";

const BOOLEAN_TRUE = "true";
const BOOLEAN_FALSE = "false";

type DocumentationChangeRow = {
    readonly key: string;
    readonly documentSectionReference: string;
    readonly oldText: string;
    readonly newText: string;
};

type DispositiveItemRow = {
    readonly key: string;
    readonly value: string;
};

type FormState = {
    readonly legalBasisCorrection: readonly AmendmentDecisionLegalBasis[];
    readonly additionalLegalBasis: string;
    readonly factualCircumstances: string;
    readonly hasDocumentationChanges: string | null;
    readonly documentationChanges: readonly DocumentationChangeRow[];
    readonly dispositiveItems: readonly DispositiveItemRow[];
    readonly signatoryName: string;
};

function toBooleanValue(value: boolean | null): string | null {
    if (value === null) {
        return null;
    }

    return value ? BOOLEAN_TRUE : BOOLEAN_FALSE;
}

function initialState(decision: AmendmentDecisionView["decision"]): FormState {
    return {
        legalBasisCorrection: [...decision.legalBasisCorrection],
        additionalLegalBasis: decision.additionalLegalBasis ?? "",
        factualCircumstances: decision.factualCircumstances ?? "",
        hasDocumentationChanges: toBooleanValue(
            decision.hasDocumentationChanges,
        ),
        documentationChanges: decision.documentationChanges.map(
            (change, index) => ({
                key: `change-${index}`,
                documentSectionReference: change.documentSectionReference,
                oldText: change.oldText,
                newText: change.newText,
            }),
        ),
        dispositiveItems: decision.additionalDispositiveItems.map(
            (item, index) => ({ key: `item-${index}`, value: item }),
        ),
        signatoryName: decision.signatoryName ?? "",
    };
}

export function AmendmentDecisionDataForm({
    decision,
    disabled = false,
}: {
    readonly decision: AmendmentDecisionView["decision"];
    readonly disabled?: boolean;
}) {
    const t = useTranslator();
    const [state, setState] = useState<FormState>(() => initialState(decision));

    const buildInput = useCallback((): UpdateAmendmentDecisionDataFormInput => {
        const hasDocumentationChanges =
            state.hasDocumentationChanges === null
                ? null
                : state.hasDocumentationChanges === BOOLEAN_TRUE;

        return {
            amendmentDecisionId: decision.id,
            legalBasisCorrection: [...state.legalBasisCorrection],
            additionalLegalBasis:
                state.additionalLegalBasis.trim() === ""
                    ? null
                    : state.additionalLegalBasis.trim(),
            factualCircumstances: state.factualCircumstances,
            hasDocumentationChanges,
            documentationChanges:
                hasDocumentationChanges === true
                    ? state.documentationChanges.map((row) => ({
                          documentSectionReference:
                              row.documentSectionReference,
                          oldText: row.oldText,
                          newText: row.newText,
                      }))
                    : [],
            additionalDispositiveItems: state.dispositiveItems.map(
                (row) => row.value,
            ),
            signatoryName: state.signatoryName,
        };
    }, [state, decision.id]);

    const { isPending, formProps } =
        useFormAction<UpdateAmendmentDecisionDataFormInput>({
            action: async (input) =>
                toFieldNameIssuePaths(
                    await updateAmendmentDecisionDataAction(input),
                ),
            successMessage: str.procedures.decision.saved,
            toInputAction: buildInput,
        });
    const submitConfirmation = useConfirmedSubmit(
        formProps.onSubmit,
        decision.status === AmendmentDecisionStatus.ReadyForSign,
    );

    const legalBasisOptions = useMemo(
        () => [
            {
                value: AmendmentDecisionLegalBasis.Art79_4_5,
                label: t(
                    str.procedures.decision.amendmentData.legalBasisCorrections
                        .art79_4_5,
                ),
            },
            {
                value: AmendmentDecisionLegalBasis.Art81_2,
                label: t(
                    str.procedures.decision.amendmentData.legalBasisCorrections
                        .art81_2,
                ),
            },
            {
                value: AmendmentDecisionLegalBasis.Art94_2_3,
                label: t(
                    str.procedures.decision.amendmentData.legalBasisCorrections
                        .art94_2_3,
                ),
            },
        ],
        [t],
    );

    const yesNoOptions = useMemo(
        () => [
            { value: BOOLEAN_TRUE, label: t(str.procedures.basicData.yes) },
            { value: BOOLEAN_FALSE, label: t(str.procedures.basicData.no) },
        ],
        [t],
    );

    const addDocumentationChange = useCallback(() => {
        setState((current) => ({
            ...current,
            documentationChanges: [
                ...current.documentationChanges,
                {
                    key: crypto.randomUUID(),
                    documentSectionReference: "",
                    oldText: "",
                    newText: "",
                },
            ],
        }));
    }, []);

    const removeDocumentationChange = useCallback((key: string) => {
        setState((current) => ({
            ...current,
            documentationChanges: current.documentationChanges.filter(
                (row) => row.key !== key,
            ),
        }));
    }, []);

    const updateDocumentationChange = useCallback(
        (
            key: string,
            field: "documentSectionReference" | "oldText" | "newText",
            value: string,
        ) => {
            setState((current) => ({
                ...current,
                documentationChanges: current.documentationChanges.map((row) =>
                    row.key === key ? { ...row, [field]: value } : row,
                ),
            }));
        },
        [],
    );

    const addDispositiveItem = useCallback(() => {
        setState((current) => ({
            ...current,
            dispositiveItems: [
                ...current.dispositiveItems,
                { key: crypto.randomUUID(), value: "" },
            ],
        }));
    }, []);

    const removeDispositiveItem = useCallback((key: string) => {
        setState((current) => ({
            ...current,
            dispositiveItems: current.dispositiveItems.filter(
                (row) => row.key !== key,
            ),
        }));
    }, []);

    const updateDispositiveItem = useCallback((key: string, value: string) => {
        setState((current) => ({
            ...current,
            dispositiveItems: current.dispositiveItems.map((row) =>
                row.key === key ? { ...row, value } : row,
            ),
        }));
    }, []);

    const hasDocumentationChanges =
        state.hasDocumentationChanges === BOOLEAN_TRUE;

    return (
        <NkrForm
            className="grid gap-6"
            {...formProps}
            onSubmit={submitConfirmation.onSubmit}
        >
            <FieldSet disabled={disabled}>
                <div className="grid gap-6">
                    <FieldSet>
                        <FieldLegend>
                            {t(
                                str.procedures.decision.initialData
                                    .legalBasisTitle,
                            )}
                        </FieldLegend>
                        <p className="text-sm text-muted-foreground">
                            {decision.legalBasisBase}
                        </p>
                        {decision.legalBasisArt17 ? (
                            <p className="text-sm text-muted-foreground">
                                {decision.legalBasisArt17}
                            </p>
                        ) : null}
                        <NkrCheckboxGroup
                            disabled={disabled}
                            label={t(
                                str.procedures.decision.amendmentData
                                    .legalBasisCorrection,
                            )}
                            name="legalBasisCorrection"
                            onValuesChange={(values) =>
                                setState((current) => ({
                                    ...current,
                                    legalBasisCorrection: values.filter(
                                        isValidAmendmentDecisionLegalBasis,
                                    ),
                                }))
                            }
                            options={legalBasisOptions}
                            required
                            showRequiredMark
                            values={state.legalBasisCorrection}
                        />
                        <div className="sm:w-1/2">
                            <NkrTextarea
                                autoComplete="off"
                                characterLimit={StringType.Text500}
                                description={t(
                                    str.procedures.decision.initialData
                                        .additionalLegalBasisHint,
                                )}
                                label={t(
                                    str.procedures.decision.initialData
                                        .additionalLegalBasis,
                                )}
                                name="additionalLegalBasis"
                                onChange={(event) =>
                                    setState((current) => ({
                                        ...current,
                                        additionalLegalBasis:
                                            event.target.value,
                                    }))
                                }
                                value={state.additionalLegalBasis}
                            />
                        </div>
                    </FieldSet>

                    <NkrTextarea
                        autoComplete="off"
                        characterLimit={StringType.Text4000}
                        label={t(
                            str.procedures.decision.amendmentData
                                .factualCircumstances,
                        )}
                        name="factualCircumstances"
                        onChange={(event) =>
                            setState((current) => ({
                                ...current,
                                factualCircumstances: event.target.value,
                            }))
                        }
                        required
                        rows={5}
                        showRequiredMark
                        value={state.factualCircumstances}
                    />

                    <NkrRadioGroup
                        disabled={disabled}
                        label={t(
                            str.procedures.decision.amendmentData
                                .hasDocumentationChanges,
                        )}
                        name="hasDocumentationChanges"
                        onValueChange={(value) =>
                            setState((current) => ({
                                ...current,
                                hasDocumentationChanges: value,
                                documentationChanges:
                                    value === BOOLEAN_TRUE
                                        ? current.documentationChanges
                                        : [],
                            }))
                        }
                        options={yesNoOptions}
                        required
                        showRequiredMark
                        value={state.hasDocumentationChanges}
                    />

                    {hasDocumentationChanges && (
                        <FieldSet>
                            <div className="flex items-center justify-between gap-4">
                                <FieldLegend>
                                    {t(
                                        str.procedures.decision.amendmentData
                                            .documentationChanges,
                                    )}
                                </FieldLegend>
                                <Button
                                    color="blue"
                                    disabled={disabled}
                                    emphasis="secondary"
                                    onClick={addDocumentationChange}
                                    size="sm"
                                    type="button"
                                >
                                    {t(
                                        str.procedures.decision.amendmentData
                                            .addDocumentationChange,
                                    )}
                                </Button>
                            </div>
                            <p className="text-sm text-muted-foreground">
                                {t(
                                    str.procedures.decision.amendmentData
                                        .documentationChangesInstruction,
                                )}
                            </p>
                            <div className="grid gap-6">
                                {state.documentationChanges.map(
                                    (row, index) => (
                                        <div
                                            className="grid gap-3 border-b border-slate-200 pb-6 last:border-b-0"
                                            key={row.key}
                                        >
                                            <NkrTextarea
                                                autoComplete="off"
                                                characterLimit={
                                                    StringType.Text4000
                                                }
                                                label={t(
                                                    str.procedures.decision
                                                        .amendmentData
                                                        .documentationChangeFields
                                                        .documentSectionReference,
                                                )}
                                                name={`documentationChanges.${index}.documentSectionReference`}
                                                onChange={(event) =>
                                                    updateDocumentationChange(
                                                        row.key,
                                                        "documentSectionReference",
                                                        event.target.value,
                                                    )
                                                }
                                                rows={2}
                                                value={
                                                    row.documentSectionReference
                                                }
                                            />
                                            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start">
                                                <NkrTextarea
                                                    autoComplete="off"
                                                    characterLimit={
                                                        StringType.Text4000
                                                    }
                                                    label={t(
                                                        str.procedures.decision
                                                            .amendmentData
                                                            .documentationChangeFields
                                                            .oldText,
                                                    )}
                                                    name={`documentationChanges.${index}.oldText`}
                                                    onChange={(event) =>
                                                        updateDocumentationChange(
                                                            row.key,
                                                            "oldText",
                                                            event.target.value,
                                                        )
                                                    }
                                                    rows={3}
                                                    value={row.oldText}
                                                />
                                                <NkrTextarea
                                                    autoComplete="off"
                                                    characterLimit={
                                                        StringType.Text4000
                                                    }
                                                    label={t(
                                                        str.procedures.decision
                                                            .amendmentData
                                                            .documentationChangeFields
                                                            .newText,
                                                    )}
                                                    name={`documentationChanges.${index}.newText`}
                                                    onChange={(event) =>
                                                        updateDocumentationChange(
                                                            row.key,
                                                            "newText",
                                                            event.target.value,
                                                        )
                                                    }
                                                    rows={3}
                                                    value={row.newText}
                                                />
                                                <NkrRowRemoveButton
                                                    disabled={disabled}
                                                    label={t(
                                                        str.procedures.decision
                                                            .amendmentData
                                                            .removeDocumentationChange,
                                                    )}
                                                    onRemove={() =>
                                                        removeDocumentationChange(
                                                            row.key,
                                                        )
                                                    }
                                                />
                                            </div>
                                        </div>
                                    ),
                                )}
                            </div>
                            <DocumentationChangesError />
                        </FieldSet>
                    )}

                    {hasDocumentationChanges && <Separator />}

                    <FieldSet>
                        <div className="flex items-center justify-between gap-4">
                            <FieldLegend>
                                {t(
                                    str.procedures.decision.amendmentData
                                        .dispositiveItems,
                                )}
                            </FieldLegend>
                            <Button
                                color="blue"
                                disabled={disabled}
                                emphasis="secondary"
                                onClick={addDispositiveItem}
                                size="sm"
                                type="button"
                            >
                                {t(
                                    str.procedures.decision.amendmentData
                                        .addDispositiveItem,
                                )}
                            </Button>
                        </div>
                        <div className="grid gap-3">
                            {state.dispositiveItems.map((row, index) => (
                                <div
                                    className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
                                    key={row.key}
                                >
                                    <NkrTextarea
                                        autoComplete="off"
                                        characterLimit={StringType.Text4000}
                                        label={t(
                                            str.procedures.decision
                                                .amendmentData.dispositiveItem,
                                        )}
                                        name={`additionalDispositiveItems.${index}`}
                                        onChange={(event) =>
                                            updateDispositiveItem(
                                                row.key,
                                                event.target.value,
                                            )
                                        }
                                        rows={3}
                                        value={row.value}
                                    />
                                    <NkrRowRemoveButton
                                        disabled={disabled}
                                        label={t(
                                            str.procedures.decision
                                                .amendmentData
                                                .removeDispositiveItem,
                                        )}
                                        onRemove={() =>
                                            removeDispositiveItem(row.key)
                                        }
                                    />
                                </div>
                            ))}
                        </div>
                    </FieldSet>

                    <div className="sm:w-1/2">
                        <NkrTextInput
                            autoComplete="off"
                            characterLimit={StringType.Text100}
                            label={t(
                                str.procedures.decision.approvalAct
                                    .signatoryName,
                            )}
                            name="signatoryName"
                            onChange={(event) =>
                                setState((current) => ({
                                    ...current,
                                    signatoryName: event.target.value,
                                }))
                            }
                            required
                            showRequiredMark
                            value={state.signatoryName}
                        />
                    </div>

                    <NkrReadOnlyFieldValue
                        label={t(
                            str.procedures.decision.initialData.appealText,
                        )}
                        value={decision.appealText}
                    />
                </div>
            </FieldSet>

            <div className="flex justify-end">
                <Button
                    color="blue"
                    disabled={disabled || isPending}
                    type="submit"
                >
                    {t(str.procedures.decision.save)}
                </Button>
            </div>
            <DecisionDataResetConfirmationDialog
                description={
                    str.procedures.decision.dataReset
                        .signatureConfirmDescription
                }
                onCancelAction={submitConfirmation.cancel}
                onConfirmAction={submitConfirmation.confirm}
                open={submitConfirmation.isConfirmationOpen}
            />
        </NkrForm>
    );
}

// The empty-list "at least one change" error carries the path
// `["documentationChanges"]`, which matches no rendered input, and the toast is
// suppressed whenever validation issues exist — so it must be surfaced here or
// the failure is silent.
function DocumentationChangesError() {
    const t = useTranslator();
    const error = useFieldError();
    const message = formValidationService.getFieldValidationError(
        error,
        "documentationChanges",
        t,
    );

    if (!message) {
        return null;
    }

    return <FieldError>{message}</FieldError>;
}

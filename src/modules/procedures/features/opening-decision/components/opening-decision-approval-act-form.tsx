"use client";

import { useCallback, useState } from "react";

import { formatDate } from "@/building-blocks/application/format";
import {
    toFieldNameIssuePaths,
    useFormAction,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { StringType } from "@/building-blocks/domain/string-type";
import { NkrFieldValue } from "@/components/common/nkr-field-value";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import type { OpeningDecisionView } from "../application/get-opening-decision-view/get-opening-decision-view";
import { updateOpeningDecisionApprovalActDataAction } from "../application/update-opening-decision-approval-act-data/update-opening-decision-approval-act-data.action";
import type { UpdateOpeningDecisionApprovalActDataFormInput } from "../application/update-opening-decision-approval-act-data/update-opening-decision-approval-act-data.validation";

type FormState = {
    readonly approvalActAuthority: string;
    readonly approvalActNumber: string;
    readonly approvalActDate: Date | null;
    readonly signatoryName: string;
};

function initialState(decision: OpeningDecisionView["decision"]): FormState {
    return {
        approvalActAuthority: decision.approvalActAuthority ?? "",
        approvalActNumber: decision.approvalActNumber ?? "",
        approvalActDate: decision.approvalActDate,
        signatoryName: decision.signatoryName ?? "",
    };
}

export function OpeningDecisionApprovalActForm({
    decision,
    disabled = false,
}: {
    readonly decision: OpeningDecisionView["decision"];
    readonly disabled?: boolean;
}) {
    const t = useTranslator();
    const [state, setState] = useState<FormState>(() => initialState(decision));

    const buildInput =
        useCallback((): UpdateOpeningDecisionApprovalActDataFormInput => {
            return {
                openingDecisionId: decision.id,
                approvalActAuthority: state.approvalActAuthority,
                approvalActNumber: state.approvalActNumber,
                approvalActDate: state.approvalActDate,
                signatoryName: state.signatoryName,
            };
        }, [state, decision.id]);

    const { isPending, formProps } =
        useFormAction<UpdateOpeningDecisionApprovalActDataFormInput>({
            action: async (input) =>
                toFieldNameIssuePaths(
                    await updateOpeningDecisionApprovalActDataAction(input),
                ),
            successMessage: str.procedures.decision.saved,
            toInputAction: buildInput,
        });

    const setText = useCallback(
        (field: Exclude<keyof FormState, "approvalActDate">) =>
            (event: React.ChangeEvent<HTMLInputElement>) =>
                setState((current) => ({
                    ...current,
                    [field]: event.target.value,
                })),
        [],
    );

    if (disabled) {
        return <OpeningDecisionApprovalActView decision={decision} />;
    }

    return (
        <NkrForm className="grid gap-6" {...formProps}>
            <FieldSet>
                <div className="grid gap-6">
                    <div className="grid gap-6 sm:grid-cols-2">
                        <NkrTextInput
                            autoComplete="off"
                            characterLimit={StringType.Text50}
                            showRequiredMark
                            label={t(
                                str.procedures.decision.approvalAct
                                    .approvalActAuthority,
                            )}
                            name="approvalActAuthority"
                            onChange={setText("approvalActAuthority")}
                            required
                            value={state.approvalActAuthority}
                        />
                        <NkrTextInput
                            autoComplete="off"
                            characterLimit={StringType.Text25}
                            showRequiredMark
                            label={t(
                                str.procedures.decision.approvalAct
                                    .approvalActNumber,
                            )}
                            name="approvalActNumber"
                            onChange={setText("approvalActNumber")}
                            required
                            value={state.approvalActNumber}
                        />
                    </div>
                    <div className="grid gap-6 sm:grid-cols-2">
                        <NkrDatePicker
                            label={
                                str.procedures.decision.approvalAct
                                    .approvalActDate
                            }
                            name="approvalActDate"
                            onValueChange={(value) =>
                                setState((current) => ({
                                    ...current,
                                    approvalActDate: value ?? null,
                                }))
                            }
                            required
                            showRequiredMark
                            value={state.approvalActDate}
                        />
                        <NkrTextInput
                            autoComplete="off"
                            characterLimit={StringType.Text100}
                            showRequiredMark
                            label={t(
                                str.procedures.decision.approvalAct
                                    .signatoryName,
                            )}
                            name="signatoryName"
                            onChange={setText("signatoryName")}
                            required
                            value={state.signatoryName}
                        />
                    </div>
                </div>
            </FieldSet>

            <div className="flex justify-end">
                <Button color="blue" disabled={isPending} type="submit">
                    {t(str.procedures.decision.save)}
                </Button>
            </div>
        </NkrForm>
    );
}

function OpeningDecisionApprovalActView({
    decision,
}: {
    readonly decision: OpeningDecisionView["decision"];
}) {
    const t = useTranslator();

    return (
        <div className="grid gap-6">
            <div className="grid gap-6 sm:grid-cols-2">
                <NkrFieldValue
                    label={t(
                        str.procedures.decision.approvalAct
                            .approvalActAuthority,
                    )}
                    value={decision.approvalActAuthority}
                />
                <NkrFieldValue
                    label={t(
                        str.procedures.decision.approvalAct.approvalActNumber,
                    )}
                    value={decision.approvalActNumber}
                />
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
                <NkrFieldValue
                    label={t(
                        str.procedures.decision.approvalAct.approvalActDate,
                    )}
                    value={
                        decision.approvalActDate
                            ? formatDate(decision.approvalActDate)
                            : null
                    }
                />
                <NkrFieldValue
                    label={t(str.procedures.decision.approvalAct.signatoryName)}
                    value={decision.signatoryName}
                />
            </div>
        </div>
    );
}

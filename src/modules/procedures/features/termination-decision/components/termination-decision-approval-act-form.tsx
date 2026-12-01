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
import type { TerminationDecisionView } from "../application/get-termination-decision-view/get-termination-decision-view";
import { updateTerminationDecisionApprovalActDataAction } from "../application/update-termination-decision-approval-act-data/update-termination-decision-approval-act-data.action";
import type { UpdateTerminationDecisionApprovalActDataFormInput } from "../application/update-termination-decision-approval-act-data/update-termination-decision-approval-act-data.validation";

type FormState = {
    readonly approvalActAuthority: string;
    readonly approvalActNumber: string;
    readonly approvalActDate: Date | null;
    readonly signatoryName: string;
};

function initialState(
    decision: TerminationDecisionView["decision"],
): FormState {
    return {
        approvalActAuthority: decision.approvalActAuthority ?? "",
        approvalActNumber: decision.approvalActNumber ?? "",
        approvalActDate: decision.approvalActDate,
        signatoryName: decision.signatoryName ?? "",
    };
}

export function TerminationDecisionApprovalActForm({
    decision,
    disabled = false,
}: {
    readonly decision: TerminationDecisionView["decision"];
    readonly disabled?: boolean;
}) {
    const t = useTranslator();
    const [state, setState] = useState<FormState>(() => initialState(decision));

    const buildInput =
        useCallback((): UpdateTerminationDecisionApprovalActDataFormInput => {
            return {
                terminationDecisionId: decision.id,
                approvalActAuthority: state.approvalActAuthority,
                approvalActNumber: state.approvalActNumber,
                approvalActDate: state.approvalActDate,
                signatoryName: state.signatoryName,
            };
        }, [state, decision.id]);

    const { isPending, formProps } =
        useFormAction<UpdateTerminationDecisionApprovalActDataFormInput>({
            action: async (input) =>
                toFieldNameIssuePaths(
                    await updateTerminationDecisionApprovalActDataAction(input),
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
        return <TerminationDecisionApprovalActView decision={decision} />;
    }

    return (
        <NkrForm className="grid gap-6" {...formProps}>
            <FieldSet>
                <div className="grid gap-6">
                    <div className="grid gap-6 sm:grid-cols-2">
                        <NkrTextInput
                            characterLimit={StringType.Text50}
                            label={t(
                                str.procedures.decision.approvalAct
                                    .approvalActAuthority,
                            )}
                            name="approvalActAuthority"
                            onChange={setText("approvalActAuthority")}
                            required
                            showRequiredMark
                            value={state.approvalActAuthority}
                        />
                        <NkrTextInput
                            characterLimit={StringType.Text25}
                            label={t(
                                str.procedures.decision.approvalAct
                                    .approvalActNumber,
                            )}
                            name="approvalActNumber"
                            onChange={setText("approvalActNumber")}
                            required
                            showRequiredMark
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
                            characterLimit={StringType.Text100}
                            label={t(
                                str.procedures.decision.approvalAct
                                    .signatoryName,
                            )}
                            name="signatoryName"
                            onChange={setText("signatoryName")}
                            required
                            showRequiredMark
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

function TerminationDecisionApprovalActView({
    decision,
}: {
    readonly decision: TerminationDecisionView["decision"];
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

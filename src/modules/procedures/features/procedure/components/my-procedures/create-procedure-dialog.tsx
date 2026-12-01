"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useFormAction } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { concessionNameMaxLength } from "@/building-blocks/domain/concession-name-max-length";
import { failureKind, type ResultError } from "@/building-blocks/domain/result";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrMultiCombobox } from "@/components/forms/nkr-multi-combobox";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { Button } from "@/components/ui/button";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import type { CreateProcedureFormInput } from "../../application/create-procedure/create-procedure.validation";
import type { JointConcedentPickerOption } from "../../application/get-joint-concedent-picker-options/get-joint-concedent-picker-options";
import { ConcedentProfileRequiredDialog } from "./concedent-profile-required-dialog";

const ABOVE_THRESHOLD_VALUE = "true";
const BELOW_THRESHOLD_VALUE = "false";

const SINGLE_CONCEDENT_VALUE = "single";
const JOINT_CONCESSION_VALUE = "joint";

// The wire contract carries the concedents' ids alone, so an unanswered picker
// would reach the server as a silently single-concedent procedure. The form runs
// with `noValidate`, which rules out the browser's own required check, so the
// dialog blocks the submit itself and reports it on the field.
const jointConcedentRequiredError: ResultError = {
    kind: failureKind.validation,
    messageKeyword: str.procedures.myProcedures.create.jointConcedentRequired,
    issues: [
        {
            path: ["jointConcedentOrganizationIds"],
            messageKeyword:
                str.procedures.myProcedures.create.jointConcedentRequired,
        },
    ],
};

export function CreateProcedureDialog({
    canViewConcedentProfile,
    organizationId,
    isConcedentProfileValid,
    jointConcedentOptions,
}: {
    readonly canViewConcedentProfile: boolean;
    readonly organizationId: string;
    readonly isConcedentProfileValid: boolean;
    readonly jointConcedentOptions: readonly JointConcedentPickerOption[];
}) {
    const t = useTranslator();
    const router = useRouter();
    const formRef = useRef<HTMLFormElement>(null);
    const [open, setOpen] = useState(false);
    const [profileRequiredOpen, setProfileRequiredOpen] = useState(false);
    const [isAboveEuropeanThreshold, setIsAboveEuropeanThreshold] =
        useState<string>(BELOW_THRESHOLD_VALUE);
    const [concessionKind, setConcessionKind] = useState<string>(
        SINGLE_CONCEDENT_VALUE,
    );
    const [jointConcedentOrganizationIds, setJointConcedentOrganizationIds] =
        useState<string[]>([]);
    const [isJointConcedentMissing, setIsJointConcedentMissing] =
        useState(false);

    const isJointConcession = concessionKind === JOINT_CONCESSION_VALUE;

    const { isPending, reset, formProps } = useFormAction<
        CreateProcedureFormInput,
        { procedureId: string }
    >({
        action: createProcedureAction,
        successMessage: str.procedures.myProcedures.create.created,
        onSuccessAction: ({ procedureId }) => {
            closeDialog();
            router.push(
                `/concedent/${organizationId}/procedures/${procedureId}`,
            );
        },
        toInputAction: (formData) => ({
            concessionName: String(formData.get("concessionName") ?? ""),
            isAboveEuropeanThreshold:
                isAboveEuropeanThreshold === ABOVE_THRESHOLD_VALUE,
            jointConcedentOrganizationIds,
        }),
    });

    function closeDialog() {
        setOpen(false);
        setIsAboveEuropeanThreshold(BELOW_THRESHOLD_VALUE);
        setConcessionKind(SINGLE_CONCEDENT_VALUE);
        setJointConcedentOrganizationIds([]);
        setIsJointConcedentMissing(false);
        reset();
        formRef.current?.reset();
    }

    // Leaving the joint option clears the selection, so concedents picked and
    // then abandoned cannot silently create a joint procedure.
    function handleConcessionKindChange(next: string) {
        setConcessionKind(next);
        if (next !== JOINT_CONCESSION_VALUE) {
            setJointConcedentOrganizationIds([]);
            setIsJointConcedentMissing(false);
        }
    }

    function handleJointConcedentsChange(values: string[]) {
        setJointConcedentOrganizationIds(values);
        setIsJointConcedentMissing(false);
    }

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        if (isJointConcession && jointConcedentOrganizationIds.length === 0) {
            event.preventDefault();
            setIsJointConcedentMissing(true);
            return;
        }

        formProps.onSubmit(event);
    }

    function handleOpenChange(next: boolean) {
        if (next) {
            setOpen(true);
            return;
        }
        // A pending submission must finish before the dialog can close, so a
        // late validation result can't repopulate a form the user has dismissed.
        if (isPending) {
            return;
        }
        closeDialog();
    }

    function handleOpenClick() {
        if (!isConcedentProfileValid) {
            setProfileRequiredOpen(true);
            return;
        }
        setOpen(true);
    }

    return (
        <>
            <Button color="orange" onClick={handleOpenClick}>
                {t(str.procedures.myProcedures.create.open)}
            </Button>
            <ConcedentProfileRequiredDialog
                canViewConcedentProfile={canViewConcedentProfile}
                open={profileRequiredOpen}
                onOpenChangeAction={setProfileRequiredOpen}
                organizationId={organizationId}
            />
            <NkrDialog
                cancel={{
                    labelKeyword: str.procedures.myProcedures.create.close,
                    disabled: isPending,
                }}
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending
                        ? str.procedures.myProcedures.create.submitting
                        : str.procedures.myProcedures.create.submit,
                    onClick: () => formRef.current?.requestSubmit(),
                }}
                onOpenChangeAction={handleOpenChange}
                open={open}
                title={str.procedures.myProcedures.create.title}
            >
                <NkrForm
                    className="grid gap-4"
                    ref={formRef}
                    {...formProps}
                    onSubmit={handleSubmit}
                >
                    <NkrTextarea
                        autoComplete="off"
                        characterLimit={concessionNameMaxLength(
                            isAboveEuropeanThreshold === ABOVE_THRESHOLD_VALUE,
                        )}
                        required
                        label={t(
                            str.procedures.myProcedures.create.concessionName,
                        )}
                        name="concessionName"
                    />
                    <NkrRadioGroup
                        required
                        label={t(
                            str.procedures.myProcedures.create
                                .isAboveEuropeanThreshold,
                        )}
                        name="isAboveEuropeanThreshold"
                        options={[
                            {
                                value: BELOW_THRESHOLD_VALUE,
                                label: t(
                                    str.procedures.myProcedures.create
                                        .belowEuropeanThreshold,
                                ),
                            },
                            {
                                value: ABOVE_THRESHOLD_VALUE,
                                label: t(
                                    str.procedures.myProcedures.create
                                        .aboveEuropeanThreshold,
                                ),
                            },
                        ]}
                        value={isAboveEuropeanThreshold}
                        onValueChange={setIsAboveEuropeanThreshold}
                    />
                    <NkrRadioGroup
                        required
                        label={t(
                            str.procedures.myProcedures.create.concessionKind,
                        )}
                        name="concessionKind"
                        options={[
                            {
                                value: SINGLE_CONCEDENT_VALUE,
                                label: t(
                                    str.procedures.myProcedures.create
                                        .singleConcedent,
                                ),
                            },
                            {
                                value: JOINT_CONCESSION_VALUE,
                                label: t(
                                    str.procedures.myProcedures.create
                                        .jointConcession,
                                ),
                            },
                        ]}
                        value={concessionKind}
                        onValueChange={handleConcessionKindChange}
                    />
                    {isJointConcession && (
                        <NkrMultiCombobox
                            required
                            emptyText={t(
                                str.procedures.myProcedures.create
                                    .jointConcedentNoResults,
                            )}
                            label={t(
                                str.procedures.myProcedures.create
                                    .jointConcedent,
                            )}
                            name="jointConcedentOrganizationIds"
                            onValuesChange={handleJointConcedentsChange}
                            options={jointConcedentOptions}
                            placeholder={t(
                                str.procedures.myProcedures.create
                                    .jointConcedentPlaceholder,
                            )}
                            resultError={
                                isJointConcedentMissing
                                    ? jointConcedentRequiredError
                                    : undefined
                            }
                            values={jointConcedentOrganizationIds}
                        />
                    )}
                </NkrForm>
            </NkrDialog>
        </>
    );
}

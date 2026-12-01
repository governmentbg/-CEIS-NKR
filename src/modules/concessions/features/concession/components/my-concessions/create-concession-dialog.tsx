"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useFormAction } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    ConcessionLaw,
    isSpecialConcessionLaw,
    isSpecialConcessionLawAvailableToConcedent,
    type SpecialConcessionLaw,
    specialConcessionLaws,
} from "@/building-blocks/domain/concession-law";
import { concessionNameMaxLength } from "@/building-blocks/domain/concession-name-max-length";
import { failureKind, type ResultError } from "@/building-blocks/domain/result";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrSelect } from "@/components/forms/nkr-select";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { Button } from "@/components/ui/button";
import { createConcessionAction } from "../../application/create-concession/create-concession.action";
import type { CreateConcessionFormInput } from "../../application/create-concession/create-concession.validation";
import { ConcedentProfileRequiredDialog } from "./concedent-profile-required-dialog";

// ЗК is offered only as a concession under Приложение № 4 към чл. 26 ЗК,
// awarded without a procedure; every other ЗК concession is born of a completed
// procedure (docs/adr/0023-zk-annex4-exception-concessions.md).
const zkAnnex4Choice = "ZK_ANNEX_4";

type LawChoice = SpecialConcessionLaw | typeof zkAnnex4Choice;

const lawChoiceKeywords: Record<LawChoice, Keyword> = {
    [zkAnnex4Choice]: str.concessions.myConcessions.create.lawZkAnnex4,
    [ConcessionLaw.Zuchk]: str.concessions.law.zuchk,
    [ConcessionLaw.Zpb]: str.concessions.law.zpb,
    [ConcessionLaw.Zv]: str.concessions.law.zv,
};

function toLawChoices(
    concedentType: ConcedentType | null,
): readonly LawChoice[] {
    return [
        zkAnnex4Choice,
        ...specialConcessionLaws.filter(
            (law) =>
                concedentType === null ||
                isSpecialConcessionLawAvailableToConcedent(law, concedentType),
        ),
    ];
}

const thresholdAbove = "above";
const thresholdBelow = "below";

type ThresholdChoice = typeof thresholdAbove | typeof thresholdBelow;

function isLawChoice(value: string): value is LawChoice {
    return value === zkAnnex4Choice || isSpecialConcessionLaw(value);
}

// The form runs with `noValidate`, which rules out the browser's own required
// check, so the dialog blocks the submit itself and reports it on the field.
const lawRequiredError: ResultError = {
    kind: failureKind.validation,
    messageKeyword: str.concessions.myConcessions.create.lawRequired,
    issues: [
        {
            path: ["law"],
            messageKeyword: str.concessions.myConcessions.create.lawRequired,
        },
    ],
};

const thresholdRequiredError: ResultError = {
    kind: failureKind.validation,
    messageKeyword: str.concessions.myConcessions.create.thresholdRequired,
    issues: [
        {
            path: ["isAboveEuropeanThreshold"],
            messageKeyword:
                str.concessions.myConcessions.create.thresholdRequired,
        },
    ],
};

export function CreateConcessionDialog({
    canViewConcedentProfile,
    concedentType,
    organizationId,
    isConcedentProfileValid,
}: {
    readonly canViewConcedentProfile: boolean;
    readonly concedentType: ConcedentType | null;
    readonly organizationId: string;
    readonly isConcedentProfileValid: boolean;
}) {
    const t = useTranslator();
    const router = useRouter();
    const formRef = useRef<HTMLFormElement>(null);
    const [open, setOpen] = useState(false);
    const [profileRequiredOpen, setProfileRequiredOpen] = useState(false);
    const [law, setLaw] = useState<LawChoice | null>(null);
    const [isLawMissing, setIsLawMissing] = useState(false);
    const [threshold, setThreshold] = useState<ThresholdChoice | null>(null);
    const [isThresholdMissing, setIsThresholdMissing] = useState(false);

    const { isPending, reset, formProps } = useFormAction<
        CreateConcessionFormInput,
        { concessionId: string }
    >({
        action: createConcessionAction,
        successMessage: str.concessions.myConcessions.create.created,
        onSuccessAction: ({ concessionId }) => {
            closeDialog();
            router.push(
                `/concedent/${organizationId}/concessions/${concessionId}`,
            );
        },
        toInputAction: (formData) => {
            const concessionName = String(formData.get("concessionName") ?? "");

            return law === zkAnnex4Choice
                ? {
                      kind: "zkAnnex4Exception",
                      isAboveEuropeanThreshold: threshold === thresholdAbove,
                      concessionName,
                  }
                : {
                      kind: "specialLaw",
                      law: law as SpecialConcessionLaw,
                      concessionName,
                  };
        },
    });

    function closeDialog() {
        setOpen(false);
        setLaw(null);
        setIsLawMissing(false);
        setThreshold(null);
        setIsThresholdMissing(false);
        reset();
        formRef.current?.reset();
    }

    function handleLawChange(value: unknown) {
        const next = value === null ? null : String(value);
        setLaw(next !== null && isLawChoice(next) ? next : null);
        setIsLawMissing(false);
    }

    function handleThresholdChange(value: string) {
        setThreshold(
            value === thresholdAbove || value === thresholdBelow ? value : null,
        );
        setIsThresholdMissing(false);
    }

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        if (law === null) {
            event.preventDefault();
            setIsLawMissing(true);
            return;
        }

        if (law === zkAnnex4Choice && threshold === null) {
            event.preventDefault();
            setIsThresholdMissing(true);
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
                {t(str.concessions.myConcessions.create.open)}
            </Button>
            <ConcedentProfileRequiredDialog
                canViewConcedentProfile={canViewConcedentProfile}
                open={profileRequiredOpen}
                onOpenChangeAction={setProfileRequiredOpen}
                organizationId={organizationId}
            />
            <NkrDialog
                className="sm:max-w-lg"
                cancel={{
                    labelKeyword: str.concessions.myConcessions.create.close,
                    disabled: isPending,
                }}
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending
                        ? str.concessions.myConcessions.create.submitting
                        : str.concessions.myConcessions.create.submit,
                    onClick: () => formRef.current?.requestSubmit(),
                }}
                onOpenChangeAction={handleOpenChange}
                open={open}
                title={str.concessions.myConcessions.create.title}
            >
                <NkrForm
                    className="grid gap-4"
                    ref={formRef}
                    {...formProps}
                    onSubmit={handleSubmit}
                >
                    <NkrMessage
                        description={
                            str.concessions.myConcessions.create.zkNotice
                        }
                    />
                    <NkrSelect
                        required
                        label={t(str.concessions.myConcessions.create.law)}
                        name="law"
                        onValueChange={handleLawChange}
                        options={toLawChoices(concedentType).map((value) => ({
                            value,
                            label: t(lawChoiceKeywords[value]),
                        }))}
                        placeholder={t(
                            str.concessions.myConcessions.create.lawPlaceholder,
                        )}
                        resultError={
                            isLawMissing ? lawRequiredError : undefined
                        }
                        value={law}
                    />
                    {law === zkAnnex4Choice && (
                        <NkrRadioGroup
                            label={t(
                                str.concessions.myConcessions.create.threshold,
                            )}
                            name="isAboveEuropeanThreshold"
                            onValueChange={handleThresholdChange}
                            options={[
                                {
                                    value: thresholdAbove,
                                    label: t(
                                        str.concessions.myConcessions.create
                                            .thresholdAbove,
                                    ),
                                },
                                {
                                    value: thresholdBelow,
                                    label: t(
                                        str.concessions.myConcessions.create
                                            .thresholdBelow,
                                    ),
                                },
                            ]}
                            required
                            resultError={
                                isThresholdMissing
                                    ? thresholdRequiredError
                                    : undefined
                            }
                            value={threshold}
                        />
                    )}
                    <NkrTextarea
                        autoComplete="off"
                        characterLimit={concessionNameMaxLength(
                            law === zkAnnex4Choice &&
                                threshold === thresholdAbove,
                        )}
                        required
                        label={t(
                            str.concessions.myConcessions.create.concessionName,
                        )}
                        name="concessionName"
                    />
                </NkrForm>
            </NkrDialog>
        </>
    );
}

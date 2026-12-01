"use client";

import { IconBellPlus } from "@tabler/icons-react";
import { useState } from "react";

import { useFormAction } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { Result } from "@/building-blocks/domain/result";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import type { ConfirmSubscriptionFormInput } from "../application/confirm-subscription/confirm-subscription.validation";
import type { RequestSubscriptionConfirmationResult } from "../application/request-subscription-confirmation/request-subscription-confirmation";

type ConfirmationStep = "email" | "code";

export function SubscribeButton<TExtra extends Record<string, unknown>>({
    extraInput,
    titleKeyword,
    promptKeyword,
    subscribeAction,
    confirmAction,
}: {
    readonly extraInput: TExtra;
    readonly titleKeyword: Keyword;
    readonly promptKeyword: Keyword;
    readonly subscribeAction: (
        input: { readonly email: string } & TExtra,
    ) => Promise<Result<RequestSubscriptionConfirmationResult>>;
    readonly confirmAction: (
        input: ConfirmSubscriptionFormInput,
    ) => Promise<Result>;
}) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);
    const [step, setStep] = useState<ConfirmationStep>("email");
    const [email, setEmail] = useState("");

    const requestForm = useFormAction<
        { readonly email: string } & TExtra,
        RequestSubscriptionConfirmationResult
    >({
        action: subscribeAction,
        successMessage: ({ alreadyConfirmed }) =>
            alreadyConfirmed
                ? str.subscriptions.success
                : str.subscriptions.confirmation.codeSent,
        onSuccessAction: ({ alreadyConfirmed }) =>
            alreadyConfirmed ? closeDialog() : setStep("code"),
        toInputAction: () => ({ email, ...extraInput }),
    });

    const confirmForm = useFormAction<ConfirmSubscriptionFormInput>({
        action: confirmAction,
        successMessage: str.subscriptions.success,
        onSuccessAction: () => closeDialog(),
        toInputAction: (formData) => ({
            email,
            code: String(formData.get("code") ?? ""),
        }),
    });

    function closeDialog() {
        setOpen(false);
        setStep("email");
        setEmail("");
        requestForm.reset();
        confirmForm.reset();
    }

    const isPending = requestForm.isPending || confirmForm.isPending;

    return (
        <>
            <Button
                color="blue"
                emphasis="secondary"
                onClick={() => setOpen(true)}
                type="button"
            >
                <IconBellPlus className="size-4" aria-hidden="true" />
                {t(str.subscriptions.submit)}
            </Button>
            <NkrDialog
                cancel={{ show: false }}
                confirm={{ show: false }}
                description={promptKeyword}
                onOpenChangeAction={(next) =>
                    next ? setOpen(true) : closeDialog()
                }
                open={open}
                title={titleKeyword}
            >
                {step === "email" ? (
                    <NkrForm className="grid gap-6" {...requestForm.formProps}>
                        <FieldSet disabled={isPending}>
                            <NkrTextInput
                                autoComplete="email"
                                label={t(str.subscriptions.emailLabel)}
                                name="email"
                                onChange={(event) =>
                                    setEmail(event.target.value)
                                }
                                placeholder={t(
                                    str.subscriptions.emailPlaceholder,
                                )}
                                required
                                type="email"
                                value={email}
                            />
                        </FieldSet>
                        <div className="flex justify-end">
                            <Button
                                color="orange"
                                disabled={isPending}
                                type="submit"
                            >
                                {t(str.subscriptions.submit)}
                            </Button>
                        </div>
                    </NkrForm>
                ) : (
                    <NkrForm className="grid gap-6" {...confirmForm.formProps}>
                        <FieldSet disabled={isPending}>
                            <NkrTextInput
                                readOnly
                                label={t(str.subscriptions.emailLabel)}
                                value={email}
                            />
                            <NkrTextInput
                                autoComplete="one-time-code"
                                inputMode="numeric"
                                label={t(
                                    str.subscriptions.confirmation.codeLabel,
                                )}
                                name="code"
                                required
                            />
                        </FieldSet>
                        <div className="flex justify-end">
                            <Button
                                color="orange"
                                disabled={isPending}
                                type="submit"
                            >
                                {t(str.subscriptions.confirmation.submit)}
                            </Button>
                        </div>
                    </NkrForm>
                )}
            </NkrDialog>
        </>
    );
}

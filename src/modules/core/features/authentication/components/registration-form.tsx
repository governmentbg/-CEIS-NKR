"use client";

import { useFormAction } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { Result } from "@/building-blocks/domain/result";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { Button } from "@/components/ui/button";

type RegistrationInput = {
    email: string;
    uniqueIdentificationNumber: string;
    password: string;
    returnUrl: string;
};

type RegistrationAction = (input: RegistrationInput) => Promise<Result>;

export function RegistrationForm({
    action,
    returnUrl,
    prefilledEmail,
}: {
    action: RegistrationAction;
    returnUrl?: string;
    prefilledEmail?: string;
}) {
    const t = useTranslator();
    const { isPending, formProps } = useFormAction<RegistrationInput>({
        action,
        successMessage: str.core.auth.registerSubmitted,
    });
    const isEmailLocked = Boolean(prefilledEmail);

    return (
        <NkrForm className="flex w-full flex-col gap-3" {...formProps}>
            <input value={returnUrl ?? ""} name="returnUrl" type="hidden" />
            <NkrTextInput
                name="email"
                label={t(str.core.auth.email)}
                placeholder={t(str.core.auth.emailPlaceholder)}
                type="email"
                autoComplete="email"
                defaultValue={prefilledEmail}
                disabled={isEmailLocked}
                required
            />
            {isEmailLocked ? (
                <input
                    defaultValue={prefilledEmail}
                    name="email"
                    type="hidden"
                />
            ) : null}
            <NkrTextInput
                name="uniqueIdentificationNumber"
                label={t(str.core.auth.uniqueIdentificationNumber)}
                description={t(str.core.auth.developmentLoginHint)}
                placeholder={t(
                    str.core.auth.uniqueIdentificationNumberPlaceholder,
                )}
                inputMode="numeric"
                autoComplete="off"
                pattern="\d{10}"
                required
            />
            <NkrTextInput
                name="password"
                label={t(str.core.auth.password)}
                placeholder={t(str.core.auth.passwordPlaceholder)}
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
            />
            <Button
                type="submit"
                color="orange"
                emphasis="primary"
                disabled={isPending}
                className="w-full"
            >
                {isPending
                    ? t(str.core.auth.registering)
                    : t(str.core.auth.registerSubmit)}
            </Button>
        </NkrForm>
    );
}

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

type LoginInput = {
    email: string;
    password: string;
    returnUrl: string;
};

type LoginAction = (input: LoginInput) => Promise<Result>;

export function LoginForm({
    action,
    returnUrl,
    prefilledEmail,
}: {
    action: LoginAction;
    returnUrl?: string;
    prefilledEmail?: string;
}) {
    const t = useTranslator();
    const { isPending, formProps } = useFormAction<LoginInput>({
        action,
        successMessage: str.core.auth.signInSubmit,
    });
    const isEmailLocked = Boolean(prefilledEmail);

    return (
        <NkrForm className="flex w-full flex-col gap-3" {...formProps}>
            <input
                defaultValue={returnUrl ?? ""}
                name="returnUrl"
                type="hidden"
            />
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
                name="password"
                label={t(str.core.auth.password)}
                placeholder={t(str.core.auth.passwordPlaceholder)}
                type="password"
                autoComplete="current-password"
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
                    ? t(str.core.auth.signingIn)
                    : t(str.core.auth.signInSubmit)}
            </Button>
        </NkrForm>
    );
}

"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
    setRequestLanguage,
    str,
} from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import {
    authenticationService,
    isDevelopmentAuthMode,
} from "@/building-blocks/infrastructure/authentication";

import { loginSchema } from "./login.validation";
import { resolveLoginReturnUrl } from "./return-url";

export async function loginWithEmailAndPassword(input: {
    email: string;
    password: string;
    returnUrl: string;
}): Promise<Result> {
    if (!isDevelopmentAuthMode()) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.core.auth.developmentLoginDisabled,
        });
    }

    const validationResult = validateInput({
        schema: loginSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { email, password } = validationResult.value;
    const requestHeaders = await headers();

    let user: Awaited<
        ReturnType<typeof authenticationService.signInWithEmailAndPassword>
    >;

    try {
        user = await authenticationService.signInWithEmailAndPassword({
            email,
            password,
            requestHeaders,
        });
    } catch {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.core.auth.invalidCredentials,
        });
    }

    await setRequestLanguage(user.culture);

    redirect(resolveLoginReturnUrl(input.returnUrl));
}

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
import { getRequestIpAddress } from "@/building-blocks/infrastructure/http";

import { registerWithEmailAndPasswordUseCase } from "./register";
import { registerSchema } from "./register.validation";
import { resolveLoginReturnUrl } from "./return-url";

export async function registerWithEmailAndPassword(input: {
    email: string;
    password: string;
    uniqueIdentificationNumber: string;
    returnUrl: string;
}): Promise<Result> {
    if (!isDevelopmentAuthMode()) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.core.auth.developmentLoginDisabled,
        });
    }

    const validationResult = validateInput({
        schema: registerSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { password, uniqueIdentificationNumber } = validationResult.value;
    const email = validationResult.value.email.toLowerCase();
    const [requestHeaders, ipAddress] = await Promise.all([
        headers(),
        getRequestIpAddress(),
    ]);

    const registerResult = await registerWithEmailAndPasswordUseCase({
        email,
        password,
        uniqueIdentificationNumber,
        ipAddress,
    });

    if (!registerResult.isSuccess) {
        return registerResult;
    }

    let user: Awaited<
        ReturnType<typeof authenticationService.signInWithEmailAndPassword>
    > | null = null;

    try {
        user = await authenticationService.signInWithEmailAndPassword({
            email,
            password,
            requestHeaders,
        });
    } catch {
        user = null;
    }

    if (user) {
        await setRequestLanguage(user.culture);
    }

    redirect(resolveLoginReturnUrl(input.returnUrl));
}

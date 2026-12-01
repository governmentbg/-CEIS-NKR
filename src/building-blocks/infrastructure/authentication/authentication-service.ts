import "server-only";

import { headers } from "next/headers";
import { type CultureType, toCultureType } from "../../domain/culture-type";

import { getAuth } from "./better-auth";

type EmailPasswordSignInInput = {
    email: string;
    password: string;
    requestHeaders?: Headers;
};

type AuthenticationUserModel = {
    culture: CultureType;
    id: string;
};

type CurrentSessionContext = {
    userId: string;
};

async function handleAuthenticationRequest(
    request: Request,
): Promise<Response> {
    return getAuth().handler(request);
}

async function signInWithEmailAndPassword({
    email,
    password,
    requestHeaders,
}: EmailPasswordSignInInput): Promise<AuthenticationUserModel> {
    const result = await getAuth().api.signInEmail({
        body: {
            email,
            password,
        },
        headers: requestHeaders ?? (await headers()),
    });

    return {
        culture: toCultureType(result.user.culture),
        id: result.user.id,
    };
}

async function signOutCurrentUser(requestHeaders?: Headers): Promise<void> {
    await getAuth().api.signOut({
        headers: requestHeaders ?? (await headers()),
    });
}

async function getCurrentSessionContext(
    requestHeaders?: Headers,
): Promise<CurrentSessionContext | null> {
    const result = await getAuth().api.getSession({
        headers: requestHeaders ?? (await headers()),
    });

    if (!result) {
        return null;
    }

    return {
        userId: result.session.userId,
    };
}

export const authenticationService = {
    getCurrentSessionContext,
    handleAuthenticationRequest,
    signInWithEmailAndPassword,
    signOutCurrentUser,
};

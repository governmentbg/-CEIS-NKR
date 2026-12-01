import "server-only";

import { headers } from "next/headers";
import { str } from "../../application/localization";
import type { CultureType } from "../../domain/culture-type";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../domain/result";
import { getAuth } from "../authentication/better-auth";

type UpdateCurrentUserInput = {
    readonly culture: CultureType;
    readonly firstName: string;
    readonly lastName: string;
};

async function updateCurrentUser({
    culture,
    firstName,
    lastName,
}: UpdateCurrentUserInput): Promise<Result> {
    try {
        await getAuth().api.updateUser({
            body: {
                culture,
                lastName,
                name: firstName,
            },
            headers: await headers(),
        });

        return success();
    } catch {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.core.userProfile.updateFailed,
        });
    }
}

export const userService = {
    updateCurrentUser,
};

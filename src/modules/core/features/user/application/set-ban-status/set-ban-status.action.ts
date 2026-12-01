"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import { type Result, success } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { setBanStatusUseCase } from "./set-ban-status";
import {
    invalidSetBanStatusKeyword,
    setBanStatusSchema,
} from "./set-ban-status.validation";

export async function setBanStatusAction(
    userId: string,
    isBanned: boolean,
): Promise<Result> {
    const validationResult = validateInput({
        schema: setBanStatusSchema,
        input: { userId, isBanned },
        messageKeyword: invalidSetBanStatusKeyword,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    await authorizationService.requirePermissions({
        permissions: {
            user: [authorizationPermissions.user.ban],
        },
    });

    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();

    const result = await setBanStatusUseCase({
        userId: validationResult.value.userId,
        isBanned: validationResult.value.isBanned,
        currentUserId: currentUser.id,
    });

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/users");

    return success();
}

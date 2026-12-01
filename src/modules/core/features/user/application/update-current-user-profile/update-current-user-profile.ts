import "server-only";

import { str } from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { userRepository } from "../../infrastructure/user-repository";

export type UpdateCurrentUserProfileUseCaseInput = {
    readonly email: string;
    readonly culture: CultureType;
    readonly firstName: string;
    readonly lastName: string | null;
    readonly middleName: string | null;
    readonly phone: string | null;
    readonly userId: string;
    readonly workPosition: string | null;
};

export async function updateCurrentUserProfileUseCase({
    email,
    culture,
    firstName,
    lastName,
    middleName,
    phone,
    userId,
    workPosition,
}: UpdateCurrentUserProfileUseCaseInput): Promise<Result> {
    return executeInTransaction(async () => {
        const user = await userRepository.findByIdForUpdate(userId);

        if (!user) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.core.userProfile.updateFailed,
            });
        }

        const result = user.updateProfile({
            email,
            culture,
            firstName,
            lastName,
            middleName,
            phone,
            workPosition,
        });
        if (!result.isSuccess) {
            return result;
        }

        await userRepository.update(user);

        return success();
    });
}

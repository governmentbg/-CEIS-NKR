import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { userRepository } from "../../infrastructure/user-repository";
import type { ChangeLanguageInput } from "./change-language.validation";

export async function changeLanguageUseCase({
    culture,
    userId,
}: ChangeLanguageInput & {
    readonly userId: string;
}): Promise<Result> {
    return executeInTransaction(async () => {
        const user = await userRepository.findByIdForUpdate(userId);

        if (!user) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.core.languageSwitcher.changeFailed,
            });
        }

        const result = user.changeCulture(culture);
        if (!result.isSuccess) {
            return result;
        }

        await userRepository.update(user);

        return success();
    });
}

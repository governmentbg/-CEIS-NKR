import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { sessionRepository } from "../../../authentication/infrastructure/session-repository";
import { userRepository } from "../../infrastructure/user-repository";
import { invalidSetBanStatusKeyword } from "./set-ban-status.validation";

type SetBanStatusInput = {
    readonly userId: string;
    readonly isBanned: boolean;
    readonly currentUserId: string;
};

export async function setBanStatusUseCase({
    userId,
    isBanned,
    currentUserId,
}: SetBanStatusInput): Promise<Result> {
    if (currentUserId === userId) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.core.systemUsers.errors.cannotBlockSelf,
        });
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.user,
        operationType: applicationLogOperationType.updateUserStatus,
    });

    return executeInTransaction(async () => {
        const user = await userRepository.findByIdForUpdate(userId);

        if (!user) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: invalidSetBanStatusKeyword,
            });
        }

        const result = user.setBanned(isBanned);
        if (!result.isSuccess) {
            return result;
        }

        await userRepository.update(user);
        if (isBanned) {
            await sessionRepository.deleteAllForUser(user.id);
        }

        await writeLog({ userId, isBanned });

        return success();
    });
}

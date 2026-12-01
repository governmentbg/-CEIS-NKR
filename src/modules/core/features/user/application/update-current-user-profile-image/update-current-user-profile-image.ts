import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { queuedDomainEventDispatcher } from "@/building-blocks/infrastructure/domain-events";
import { userRepository } from "../../infrastructure/user-repository";

export type UpdateCurrentUserProfileImageInput = {
    readonly imageDocumentId: string;
    readonly imageUrl: string;
    readonly userId: string;
};

export type UpdateCurrentUserProfileImageResult = {
    readonly imageUrl: string;
};

export async function updateCurrentUserProfileImage({
    imageDocumentId,
    imageUrl,
    userId,
}: UpdateCurrentUserProfileImageInput): Promise<
    Result<UpdateCurrentUserProfileImageResult>
> {
    return executeInTransaction(async () => {
        const user = await userRepository.findByIdForUpdate(userId);

        if (!user) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.core.userProfile.updateImageFailed,
                resource: "user",
            });
        }

        const { domainEvents } = user.updateProfileImage({
            imageDocumentId,
            imageUrl,
        });

        await userRepository.update(user);
        await queuedDomainEventDispatcher.dispatchMany(domainEvents);

        return success({
            imageUrl,
        });
    });
}

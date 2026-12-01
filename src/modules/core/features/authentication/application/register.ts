import "server-only";

import { hashPassword } from "better-auth/crypto";
import { str } from "@/building-blocks/application/localization";
import {
    applicationLogActorContext,
    applicationLogModuleType,
    applicationLogOperationType,
    logCurrentUserOperation,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { getUniqueIdentificationNumberHash } from "@/building-blocks/infrastructure/authentication";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { userRepository } from "../infrastructure/user-repository";

type RegisterWithEmailAndPasswordUseCaseInput = {
    readonly email: string;
    readonly password: string;
    readonly uniqueIdentificationNumber: string;
    readonly ipAddress: string | null;
};

// The registering user is their own audit actor, so the actor cannot be
// resolved up front the way every other audited operation resolves it: the id
// only exists once the row is inserted. The request IP is resolved by the
// caller and the actor context is opened around the returned id, inside the
// transaction that carries both writes.
export async function registerWithEmailAndPasswordUseCase({
    email,
    password,
    uniqueIdentificationNumber,
    ipAddress,
}: RegisterWithEmailAndPasswordUseCaseInput): Promise<Result> {
    try {
        const uniqueIdentificationNumberHash =
            getUniqueIdentificationNumberHash(uniqueIdentificationNumber);
        const passwordHash = await hashPassword(password);

        await executeInTransaction(async () => {
            const userId = await userRepository.createCredentialUser({
                email,
                passwordHash,
                uniqueIdentificationNumberHash,
            });

            await applicationLogActorContext.runWithActor(
                { userId, ipAddress },
                () =>
                    logCurrentUserOperation({
                        moduleType: applicationLogModuleType.user,
                        operationType: applicationLogOperationType.register,
                        context: { userId },
                    }),
            );
        });
    } catch {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.core.auth.registrationFailed,
        });
    }

    return success();
}

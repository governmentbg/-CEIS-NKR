import "server-only";

import { createUuid } from "@/building-blocks/domain/ids";
import { getDatabaseClient } from "@/building-blocks/infrastructure/database";

type CreateCredentialUserInput = {
    readonly email: string;
    readonly passwordHash: string;
    readonly uniqueIdentificationNumberHash: string;
};

export const userRepository = {
    async createCredentialUser({
        email,
        passwordHash,
        uniqueIdentificationNumberHash,
    }: CreateCredentialUserInput): Promise<string> {
        const database = getDatabaseClient();
        const now = new Date();
        const user = await database.user.create({
            data: {
                id: createUuid(),
                email,
                emailVerified: true,
                uniqueIdentificationNumberHash,
                createdAt: now,
                updatedAt: now,
            },
        });

        await database.account.create({
            data: {
                id: createUuid(),
                accountId: user.id,
                providerId: "credential",
                userId: user.id,
                password: passwordHash,
                createdAt: now,
                updatedAt: now,
            },
        });

        return user.id;
    },
};

import { createHmac } from "node:crypto";
import nextEnv from "@next/env";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";

import { createUuid } from "../src/building-blocks/domain/ids";
import { createUtcSessionPoolConfig } from "../src/building-blocks/infrastructure/database/utc-session-options";
import {
    FolderType,
    OrganizationType,
    PrismaClient,
} from "../src/generated/prisma/client";
import {
    MunicipalConcessionsRootFolderName as municipalConcessionsRootFolderName,
    StateConcessionsRootFolderName as stateConcessionsRootFolderName,
} from "../src/modules/content-library/features/file-management/domain/concedent-folder-structure-names";

nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

const bootstrapIdentifier = "0000000000";
const bootstrapEmail = "system@nkr.bg";
const bootstrapPassword = "12345678aA";
const systemAdminOrganizationSlug = "system-admin";
const systemAdminOrganizationName = "System Administration";
const systemGlobalAdministratorRole = "system_global_administrator";

const auditUserId = "00000000-0000-0000-0000-000000000000";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error("DATABASE_URL must be configured before seeding.");
}

const prisma = new PrismaClient({
    adapter: new PrismaPg(createUtcSessionPoolConfig(connectionString)),
});

async function main() {
    const now = new Date();
    const identifierHash =
        getUniqueIdentificationNumberHash(bootstrapIdentifier);
    const passwordHash = await hashPassword(bootstrapPassword);

    await prisma.$transaction(async (transaction) => {
        const existingUser = await transaction.user.findFirst({
            where: {
                uniqueIdentificationNumberHash: identifierHash,
            },
        });

        const user = existingUser
            ? await transaction.user.update({
                  where: {
                      id: existingUser.id,
                  },
                  data: {
                      firstName: "System",
                      lastName: "Administrator",
                      email: bootstrapEmail,
                      emailVerified: true,
                      uniqueIdentificationNumberHash: identifierHash,
                      updatedAt: now,
                  },
              })
            : await transaction.user.upsert({
                  where: {
                      email: bootstrapEmail,
                  },
                  update: {
                      firstName: "System",
                      lastName: "Administrator",
                      emailVerified: true,
                      uniqueIdentificationNumberHash: identifierHash,
                      updatedAt: now,
                  },
                  create: {
                      id: createUuid(),
                      firstName: "System",
                      lastName: "Administrator",
                      uniqueIdentificationNumberHash: identifierHash,
                      email: bootstrapEmail,
                      emailVerified: true,
                      createdAt: now,
                      updatedAt: now,
                  },
              });

        const existingCredentialAccount = await transaction.account.findFirst({
            where: {
                providerId: "credential",
                accountId: user.id,
            },
        });

        if (existingCredentialAccount) {
            await transaction.account.update({
                where: {
                    id: existingCredentialAccount.id,
                },
                data: {
                    password: passwordHash,
                    updatedAt: now,
                },
            });
        } else {
            await transaction.account.create({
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
        }

        const organization = await transaction.organization.upsert({
            where: {
                slug: systemAdminOrganizationSlug,
            },
            update: {
                name: systemAdminOrganizationName,
                contactPersonEmail: bootstrapEmail,
                organizationType: OrganizationType.SystemAdmin,
                updatedByUserId: auditUserId,
            },
            create: {
                id: createUuid(),
                name: systemAdminOrganizationName,
                slug: systemAdminOrganizationSlug,
                contactPersonEmail: bootstrapEmail,
                organizationType: OrganizationType.SystemAdmin,
                createdByUserId: auditUserId,
                updatedByUserId: auditUserId,
            },
        });

        await transaction.employee.upsert({
            where: {
                userId_organizationId: {
                    userId: user.id,
                    organizationId: organization.id,
                },
            },
            update: {
                role: systemGlobalAdministratorRole,
                updatedByUserId: auditUserId,
            },
            create: {
                id: createUuid(),
                userId: user.id,
                organizationId: organization.id,
                role: systemGlobalAdministratorRole,
                createdByUserId: auditUserId,
                updatedByUserId: auditUserId,
            },
        });

        for (const name of [
            stateConcessionsRootFolderName,
            municipalConcessionsRootFolderName,
        ]) {
            const existingFolder = await transaction.folder.findFirst({
                where: {
                    name,
                    parentFolderId: null,
                    type: FolderType.system,
                },
            });

            const folder = existingFolder
                ? await transaction.folder.update({
                      where: {
                          id: existingFolder.id,
                      },
                      data: {
                          isPublic: true,
                          updatedAt: now,
                      },
                  })
                : await transaction.folder.create({
                      data: {
                          id: createUuid(),
                          name,
                          parentFolderId: null,
                          type: FolderType.system,
                          isPublic: true,
                          createdAt: now,
                          updatedAt: now,
                          createdByUserId: auditUserId,
                          updatedByUserId: auditUserId,
                      },
                  });

            await transaction.folderAccess.upsert({
                where: {
                    folderId_organizationId: {
                        folderId: folder.id,
                        organizationId: organization.id,
                    },
                },
                update: {},
                create: {
                    id: createUuid(),
                    folderId: folder.id,
                    organizationId: organization.id,
                    accessGivenBy: null,
                    accessGivenAt: now,
                },
            });
        }
    });
}

function getUniqueIdentificationNumberHash(value: string) {
    return createHmac("sha256", getIdentifierHashSecret())
        .update(`uin:${value}`)
        .digest("hex");
}

function getIdentifierHashSecret() {
    return (
        getRequiredSecret("AUTH_IDENTIFIER_HASH_SECRET") ??
        getBetterAuthSecret()
    );
}

function getBetterAuthSecret() {
    const secret = getRequiredSecret("BETTER_AUTH_SECRET");

    if (!secret) {
        throw new Error(
            "BETTER_AUTH_SECRET must be configured before seeding the bootstrap administrator.",
        );
    }

    return secret;
}

function getRequiredSecret(name: string) {
    const value = process.env[name];
    return value && value.length > 0 ? value : undefined;
}

main()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (error: unknown) => {
        console.error(error);
        await prisma.$disconnect();
        process.exit(1);
    });

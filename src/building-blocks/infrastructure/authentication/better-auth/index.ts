import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin, organization, testUtils } from "better-auth/plugins";
import { headers } from "next/headers";
import { createUuid } from "../../../domain/ids";
import {
    registerAuditActorSessionResolver,
    transactionalPrisma,
} from "../../database";
import {
    environmentVariableNames,
    getRequiredEnvironmentValue,
    isTestEnvironment,
} from "../../environment";
import { getClientIpAddressOptions } from "../../http/client-ip-address-options";
import { isDevelopmentAuthMode, isSamlAuthMode } from "../mode";
import { databaseHooks } from "./better-auth-database-hooks";
import { organizationPluginConfig } from "./better-auth-organization";
import { sessionConfig } from "./better-auth-session";
import { userConfig } from "./better-auth-user";
import { eauthSamlPlugin } from "./eauth-saml-plugin";

function createAuth() {
    return betterAuth({
        appName: getRequiredEnvironmentValue(environmentVariableNames.appName),
        baseURL: getRequiredEnvironmentValue(
            environmentVariableNames.appBaseUrl,
        ),
        database: prismaAdapter(transactionalPrisma, {
            provider: "postgresql",
        }),
        advanced: {
            database: {
                generateId: () => createUuid(),
            },
            ipAddress: getClientIpAddressOptions(),
        },
        emailAndPassword: {
            enabled: isDevelopmentAuthMode(),
        },
        user: userConfig,
        session: sessionConfig,
        databaseHooks,
        plugins: [
            organization(organizationPluginConfig),
            admin(),
            // The eAuth SAML endpoints only exist in the SAML authentication
            // mode, so no deployed environment running the development password
            // flow can reach them. The test environment registers them too, so
            // the integration suite can drive the real sign-in path.
            ...(isSamlAuthMode() || isTestEnvironment()
                ? [eauthSamlPlugin()]
                : []),
            nextCookies(),
            // Test-only: privileged session/user helpers, enabled only when
            // NODE_ENV=test (automated tests), so they never load in any
            // deployed environment.
            ...(isTestEnvironment() ? [testUtils()] : []),
        ],
    });
}

type AuthInstance = ReturnType<typeof createAuth>;

let authInstance: AuthInstance | undefined;

export function getAuth(): AuthInstance {
    if (!authInstance) {
        authInstance = createAuth();
    }

    return authInstance;
}

registerAuditActorSessionResolver(async () => {
    const session = await getAuth().api.getSession({
        headers: await headers(),
    });

    return session?.user.id ?? null;
});

"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    applicationLogService,
} from "@/building-blocks/application-log";
import { authenticationService } from "@/building-blocks/infrastructure/authentication";
import { getRequestIpAddress } from "@/building-blocks/infrastructure/http";

export async function signOut() {
    const requestHeaders = await headers();
    const [sessionContext, ipAddress] = await Promise.all([
        authenticationService.getCurrentSessionContext(requestHeaders),
        getRequestIpAddress(),
    ]);

    await authenticationService.signOutCurrentUser(requestHeaders);

    await logUserLogout(sessionContext, ipAddress);

    redirect("/login");
}

async function logUserLogout(
    sessionContext: { userId: string } | null,
    ipAddress: string | null,
): Promise<void> {
    if (!sessionContext) {
        return;
    }

    await applicationLogService.log({
        moduleType: applicationLogModuleType.user,
        operationType: applicationLogOperationType.logOut,
        createdByUserId: sessionContext.userId,
        ipAddress,
    });
}

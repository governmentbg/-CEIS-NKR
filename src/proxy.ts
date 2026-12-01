import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authorizationService } from "@/building-blocks/infrastructure/authorization";

export async function proxy(request: NextRequest) {
    const currentUser = await authorizationService.getCurrentUserContext(
        request.headers,
    );

    if (currentUser) {
        const hasActiveOrganization =
            !!currentUser.activeOrganizationId &&
            !!currentUser.activeOrganizationType;
        const isAcceptingInvitation =
            request.nextUrl.pathname.startsWith("/invitation-accept");

        if (!hasActiveOrganization && !isAcceptingInvitation) {
            return NextResponse.redirect(
                new URL("/no-organization", request.url),
            );
        }

        return NextResponse.next();
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set(
        "returnUrl",
        `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );

    return NextResponse.redirect(loginUrl);
}

export const config = {
    matcher: [
        "/admin/:path*",
        "/concedent/:path*",
        "/invitation-accept/:path*",
        "/user-profile/:path*",
    ],
};

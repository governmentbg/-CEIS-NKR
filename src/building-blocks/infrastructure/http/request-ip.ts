import "server-only";

import { getIP } from "better-auth/api";
import { headers } from "next/headers";

import { getClientIpAddressOptions } from "./client-ip-address-options";

// Audit records keep the whole IPv6 address. Better Auth's default collapses it
// to its /64 subnet, which suits rate limiting but would hide the host part.
const auditIpv6Subnet = 128;

export async function getRequestIpAddress(): Promise<string | null> {
    let requestHeaders: Headers;

    try {
        requestHeaders = await headers();
    } catch (error) {
        if (isMissingRequestScopeError(error)) {
            return null;
        }

        throw error;
    }

    const { ipAddressHeaders, trustedProxies } = getClientIpAddressOptions();

    return getIP(requestHeaders, {
        advanced: {
            ipAddress: {
                ipAddressHeaders,
                trustedProxies,
                ipv6Subnet: auditIpv6Subnet,
            },
        },
    });
}

function isMissingRequestScopeError(error: unknown): boolean {
    return (
        error instanceof Error &&
        error.message.includes("outside a request scope")
    );
}

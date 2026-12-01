import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock } = vi.hoisted(() => ({
    headersMock: vi.fn<() => Promise<Headers>>(),
}));

vi.mock("next/headers", () => ({
    headers: headersMock,
}));

import { getRequestIpAddress } from "../../request-ip";

const trustedProxiesVariableName = "AUTH_TRUSTED_PROXIES";
const ipAddressHeadersVariableName = "AUTH_IP_ADDRESS_HEADERS";
const forwardedForHeader = "x-forwarded-for";
const clientIpAddress = "203.0.113.5";
const proxyIpAddress = "10.0.5.12";
const loopbackIpAddress = "127.0.0.1";

function stubRequestHeaders(entries: Record<string, string>): void {
    headersMock.mockResolvedValue(new Headers(entries));
}

beforeEach(() => {
    headersMock.mockReset();
    vi.stubEnv(ipAddressHeadersVariableName, undefined);
    vi.stubEnv(trustedProxiesVariableName, undefined);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("getRequestIpAddress", () => {
    describe("success", () => {
        it("returns a single-value x-forwarded-for address when no trusted proxies are configured", async () => {
            // Arrange
            stubRequestHeaders({ [forwardedForHeader]: clientIpAddress });

            // Act
            const ipAddress = await getRequestIpAddress();

            // Assert
            expect(ipAddress).toBe(clientIpAddress);
        });

        it("returns the first untrusted hop of a chain appended by a trusted proxy", async () => {
            // Arrange
            vi.stubEnv(trustedProxiesVariableName, proxyIpAddress);
            stubRequestHeaders({
                [forwardedForHeader]: `${clientIpAddress}, ${proxyIpAddress}`,
            });

            // Act
            const ipAddress = await getRequestIpAddress();

            // Assert
            expect(ipAddress).toBe(clientIpAddress);
        });

        it("ignores a client-supplied leading address when the trusted proxy appends the real one", async () => {
            // Arrange
            const spoofedIpAddress = "1.1.1.1";
            vi.stubEnv(trustedProxiesVariableName, proxyIpAddress);
            stubRequestHeaders({
                [forwardedForHeader]: `${spoofedIpAddress}, ${clientIpAddress}, ${proxyIpAddress}`,
            });

            // Act
            const ipAddress = await getRequestIpAddress();

            // Assert
            expect(ipAddress).toBe(clientIpAddress);
        });

        it("skips every trusted hop whether listed as an address or as a CIDR range", async () => {
            // Arrange
            const loadBalancerIpAddress = "10.0.6.7";
            const loadBalancerRange = "10.0.6.0/24";
            vi.stubEnv(
                trustedProxiesVariableName,
                `${proxyIpAddress},${loadBalancerRange}`,
            );
            stubRequestHeaders({
                [forwardedForHeader]: `${clientIpAddress}, ${loadBalancerIpAddress}, ${proxyIpAddress}`,
            });

            // Act
            const ipAddress = await getRequestIpAddress();

            // Assert
            expect(ipAddress).toBe(clientIpAddress);
        });

        it("keeps the full IPv6 client address instead of collapsing it to its /64 subnet", async () => {
            // Arrange
            const ipv6ClientAddress = "2001:db8:85a3::8a2e:370:7334";
            const expandedIpv6ClientAddress =
                "2001:0db8:85a3:0000:0000:8a2e:0370:7334";
            vi.stubEnv(trustedProxiesVariableName, proxyIpAddress);
            stubRequestHeaders({
                [forwardedForHeader]: `${ipv6ClientAddress}, ${proxyIpAddress}`,
            });

            // Act
            const ipAddress = await getRequestIpAddress();

            // Assert
            expect(ipAddress).toBe(expandedIpv6ClientAddress);
        });

        it("reads the header configured in AUTH_IP_ADDRESS_HEADERS instead of x-forwarded-for", async () => {
            // Arrange
            const configuredHeader = "x-nkr-client-ip";
            const untrustedIpAddress = "198.51.100.14";
            vi.stubEnv(ipAddressHeadersVariableName, configuredHeader);
            stubRequestHeaders({
                [configuredHeader]: clientIpAddress,
                [forwardedForHeader]: untrustedIpAddress,
            });

            // Act
            const ipAddress = await getRequestIpAddress();

            // Assert
            expect(ipAddress).toBe(clientIpAddress);
        });

        it("returns the loopback fallback outside production for a multi-value chain without trusted proxies", async () => {
            // Arrange
            stubRequestHeaders({
                [forwardedForHeader]: `${clientIpAddress}, ${proxyIpAddress}`,
            });

            // Act
            const ipAddress = await getRequestIpAddress();

            // Assert
            expect(ipAddress).toBe(loopbackIpAddress);
        });

        it("returns the loopback fallback outside production when every hop in the chain is trusted", async () => {
            // Arrange
            vi.stubEnv(trustedProxiesVariableName, proxyIpAddress);
            stubRequestHeaders({ [forwardedForHeader]: proxyIpAddress });

            // Act
            const ipAddress = await getRequestIpAddress();

            // Assert
            expect(ipAddress).toBe(loopbackIpAddress);
        });

        it("returns null outside a request scope", async () => {
            // Arrange
            headersMock.mockRejectedValue(
                new Error("`headers` was called outside a request scope."),
            );

            // Act
            const ipAddress = await getRequestIpAddress();

            // Assert
            expect(ipAddress).toBeNull();
        });
    });

    describe("failure", () => {
        it("rethrows a headers error other than the missing request scope", async () => {
            // Arrange
            const unexpectedError = new Error("request store unavailable");
            headersMock.mockRejectedValue(unexpectedError);

            // Act
            const read = getRequestIpAddress();

            // Assert
            await expect(read).rejects.toBe(unexpectedError);
        });
    });
});

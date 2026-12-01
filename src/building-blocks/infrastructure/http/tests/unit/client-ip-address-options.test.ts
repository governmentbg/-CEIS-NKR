import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EnvironmentConfigurationError } from "../../../environment";
import { getClientIpAddressOptions } from "../../client-ip-address-options";

const trustedProxiesVariableName = "AUTH_TRUSTED_PROXIES";
const ipAddressHeadersVariableName = "AUTH_IP_ADDRESS_HEADERS";

beforeEach(() => {
    vi.stubEnv(ipAddressHeadersVariableName, undefined);
    vi.stubEnv(trustedProxiesVariableName, undefined);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("getClientIpAddressOptions", () => {
    describe("success", () => {
        it("defaults to the x-forwarded-for header and no trusted proxies when nothing is configured", () => {
            // Arrange
            const defaultHeader = "x-forwarded-for";

            // Act
            const options = getClientIpAddressOptions();

            // Assert
            expect(options).toEqual({
                ipAddressHeaders: [defaultHeader],
                trustedProxies: [],
            });
        });

        it("trims, lower-cases and drops empty entries of AUTH_IP_ADDRESS_HEADERS", () => {
            // Arrange
            const firstHeader = "x-real-ip";
            const secondHeader = "true-client-ip";
            vi.stubEnv(
                ipAddressHeadersVariableName,
                ` ${firstHeader.toUpperCase()}, ,${secondHeader} ,`,
            );

            // Act
            const { ipAddressHeaders } = getClientIpAddressOptions();

            // Assert
            expect(ipAddressHeaders).toEqual([firstHeader, secondHeader]);
        });

        it("accepts IPv4, IPv6, IPv4 CIDR and IPv6 CIDR entries in AUTH_TRUSTED_PROXIES", () => {
            // Arrange
            const ipv4Address = "10.0.5.12";
            const ipv6Address = "2001:db8::1";
            const ipv4Range = "10.0.6.0/24";
            const ipv6Range = "2001:db8:1::/48";
            vi.stubEnv(
                trustedProxiesVariableName,
                ` ${ipv4Address}, ${ipv6Address},${ipv4Range} , ${ipv6Range}`,
            );

            // Act
            const { trustedProxies } = getClientIpAddressOptions();

            // Assert
            expect(trustedProxies).toEqual([
                ipv4Address,
                ipv6Address,
                ipv4Range,
                ipv6Range,
            ]);
        });
    });

    describe("failure", () => {
        it("rejects AUTH_TRUSTED_PROXIES entries that are neither an IP address nor a CIDR range", () => {
            // Arrange
            const validEntry = "10.0.5.12";
            const outOfRangePrefix = "10.0.0.0/33";
            const hostName = "waf.local";
            vi.stubEnv(
                trustedProxiesVariableName,
                `${validEntry},${outOfRangePrefix},${hostName}`,
            );

            // Act
            const read = () => getClientIpAddressOptions();

            // Assert
            expect(read).toThrow(EnvironmentConfigurationError);
            expect(read).toThrow(`${outOfRangePrefix}, ${hostName}`);
        });
    });
});

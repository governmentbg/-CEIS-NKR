import "server-only";

import { z } from "zod";

import {
    EnvironmentConfigurationError,
    environmentVariableNames,
    getOptionalEnvironmentValue,
} from "../environment";

type ClientIpAddressOptions = {
    readonly ipAddressHeaders: string[];
    readonly trustedProxies: string[];
};

const defaultIpAddressHeaders = ["x-forwarded-for"];

const trustedProxySchema = z.union([
    z.ipv4(),
    z.ipv6(),
    z.cidrv4(),
    z.cidrv6(),
]);

export function getClientIpAddressOptions(): ClientIpAddressOptions {
    return {
        ipAddressHeaders: readIpAddressHeaders(),
        trustedProxies: readTrustedProxies(),
    };
}

function readIpAddressHeaders(): string[] {
    const configuredHeaders = splitCommaSeparatedList(
        getOptionalEnvironmentValue(
            environmentVariableNames.authIpAddressHeaders,
        ),
    ).map((header) => header.toLowerCase());

    return configuredHeaders.length > 0
        ? configuredHeaders
        : [...defaultIpAddressHeaders];
}

function readTrustedProxies(): string[] {
    const variableName = environmentVariableNames.authTrustedProxies;
    const trustedProxies = splitCommaSeparatedList(
        getOptionalEnvironmentValue(variableName),
    );

    const invalidEntries = trustedProxies.filter(
        (entry) => !trustedProxySchema.safeParse(entry).success,
    );

    if (invalidEntries.length > 0) {
        throw new EnvironmentConfigurationError(
            variableName,
            `Expected IP addresses or CIDR ranges for ${variableName}, received invalid entries: ${invalidEntries.join(", ")}.`,
        );
    }

    return trustedProxies;
}

function splitCommaSeparatedList(value: string | undefined): string[] {
    return (value ?? "")
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0);
}

import "server-only";

import { EnvironmentConfigurationError } from "./environment-configuration-error";
import type { EnvironmentVariableName } from "./environment-variable-names";

export function getRequiredEnvironmentValue(
    variableName: EnvironmentVariableName,
): string {
    const value = getOptionalEnvironmentValue(variableName);

    if (value === undefined) {
        throw new EnvironmentConfigurationError(variableName);
    }

    return value;
}

export function getOptionalEnvironmentValue(
    variableName: EnvironmentVariableName,
): string | undefined {
    const value = process.env[variableName]?.trim();

    return value === "" ? undefined : value;
}

export function getBooleanEnvironmentValue(
    variableName: EnvironmentVariableName,
): boolean | undefined {
    const value = getOptionalEnvironmentValue(variableName);

    if (value === undefined) {
        return undefined;
    }

    const normalizedValue = value.toLowerCase();

    if (["true"].includes(normalizedValue)) {
        return true;
    }

    if (["false"].includes(normalizedValue)) {
        return false;
    }

    throw new EnvironmentConfigurationError(
        variableName,
        `Expected boolean value for ${variableName}, received "${value}".`,
    );
}

export function getRequiredBooleanEnvironmentValue(
    variableName: EnvironmentVariableName,
): boolean {
    const value = getBooleanEnvironmentValue(variableName);

    if (value === undefined) {
        throw new EnvironmentConfigurationError(variableName);
    }

    return value;
}

export function getPositiveIntegerEnvironmentValue(
    variableName: EnvironmentVariableName,
): number | undefined {
    const value = getOptionalEnvironmentValue(variableName);

    if (value === undefined) {
        return undefined;
    }

    const parsedValue = Number.parseInt(value, 10);

    if (!Number.isInteger(parsedValue) || parsedValue <= 0) {
        throw new EnvironmentConfigurationError(
            variableName,
            `Expected positive integer value for ${variableName}, received "${value}".`,
        );
    }

    return parsedValue;
}

export function getRequiredPositiveIntegerEnvironmentValue(
    variableName: EnvironmentVariableName,
): number {
    const value = getPositiveIntegerEnvironmentValue(variableName);

    if (value === undefined) {
        throw new EnvironmentConfigurationError(variableName);
    }

    return value;
}

export function isTestEnvironment(): boolean {
    return process.env.NODE_ENV === "test";
}

export function isProductionEnvironment(): boolean {
    return process.env.NODE_ENV === "production";
}

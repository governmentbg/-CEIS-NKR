import { getRequiredEnvironmentValue } from "./environment";
import { environmentVariableNames } from "./environment-variable-names";

// Resolved relative to APP_BASE_URL as a directory, so a base URL served under
// a path prefix (https://host/nkr) keeps that prefix in the link.
export function createApplicationUrl(path: string): string {
    const baseUrl = getRequiredEnvironmentValue(
        environmentVariableNames.appBaseUrl,
    );

    return new URL(
        path.replace(/^\/+/, ""),
        baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`,
    ).toString();
}

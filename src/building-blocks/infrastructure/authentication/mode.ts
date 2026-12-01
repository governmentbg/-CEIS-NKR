export type AuthMode = "development" | "saml";

export function getAuthMode(): AuthMode {
    const configuredMode = process.env.AUTH_MODE;

    if (configuredMode === "development" || configuredMode === "saml") {
        return configuredMode;
    }

    return process.env.NODE_ENV === "development" ? "development" : "saml";
}

export function isDevelopmentAuthMode() {
    return getAuthMode() === "development";
}

export function isSamlAuthMode() {
    return getAuthMode() === "saml";
}

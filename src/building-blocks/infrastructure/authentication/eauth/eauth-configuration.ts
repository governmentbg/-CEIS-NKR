import "server-only";

import {
    EnvironmentConfigurationError,
    type EnvironmentVariableName,
    environmentVariableNames,
    getOptionalEnvironmentValue,
    getRequiredEnvironmentValue,
} from "../../environment";
import {
    getEauthIdpMetadata,
    validateEauthIdpMetadataSigningCertificates,
    validateEauthMetadataUrl,
} from "./eauth-idp-metadata";
import {
    type EauthSpConfiguration,
    getEauthSpConfiguration,
} from "./eauth-sp-configuration";

export const eauthLevelsOfAssurance = ["LOW", "SUBSTANTIAL", "HIGH"] as const;
export type EauthLevelOfAssurance = (typeof eauthLevelsOfAssurance)[number];
export const eauthSignInPath = "/api/auth/eauth/sign-in";

export type EauthConfiguration = EauthSpConfiguration & {
    readonly idpEntityId: string;
    readonly idpSigningCertificates: readonly string[];
    readonly singleSignOnServiceUrl: string;
    readonly levelOfAssurance: EauthLevelOfAssurance;
    readonly providerOid: string;
    readonly serviceOid: string;
};

const resourceRegistryOidPattern = /^2\.16\.100(\.[1-9]\d*)+$/;
const levelOfAssuranceSet = new Set<string>(eauthLevelsOfAssurance);

export async function getEauthConfiguration(): Promise<EauthConfiguration> {
    const { idpMetadataSigningCertificates, metadataUrl, ...settings } =
        readSettings();
    return {
        ...settings,
        ...(await getEauthIdpMetadata(
            metadataUrl,
            idpMetadataSigningCertificates,
        )),
    };
}

export function isEauthConfigured(): boolean {
    try {
        readSettings();
        return true;
    } catch {
        return false;
    }
}

function readSettings() {
    const spConfiguration = getEauthSpConfiguration();
    if (!spConfiguration.signing) {
        throw new EnvironmentConfigurationError(
            environmentVariableNames.eauthSpSigningCertificate,
            "A signing certificate and private key are required for eAuth sign-in.",
        );
    }
    const metadataUrl = validateEauthMetadataUrl(
        getRequiredEnvironmentValue(
            environmentVariableNames.eauthIdpMetadataUrl,
        ),
    );
    return {
        ...spConfiguration,
        metadataUrl,
        idpMetadataSigningCertificates: readIdpMetadataSigningCertificates(),
        levelOfAssurance: readLevelOfAssurance(),
        providerOid: readResourceRegistryOid(
            environmentVariableNames.eauthProviderOid,
        ),
        serviceOid: readResourceRegistryOid(
            environmentVariableNames.eauthServiceOid,
        ),
    };
}

function readIdpMetadataSigningCertificates(): readonly string[] {
    const value = getOptionalEnvironmentValue(
        environmentVariableNames.eauthIdpMetadataSigningCertificates,
    );
    return value === undefined
        ? []
        : validateEauthIdpMetadataSigningCertificates(value);
}

function readLevelOfAssurance(): EauthLevelOfAssurance {
    const value = getRequiredEnvironmentValue(
        environmentVariableNames.eauthLevelOfAssurance,
    ).toUpperCase();
    if (!levelOfAssuranceSet.has(value)) {
        throw new EnvironmentConfigurationError(
            environmentVariableNames.eauthLevelOfAssurance,
            `Expected one of ${eauthLevelsOfAssurance.join(", ")}, received "${value}".`,
        );
    }
    return value as EauthLevelOfAssurance;
}

function readResourceRegistryOid(
    variableName: EnvironmentVariableName,
): string {
    const value = getRequiredEnvironmentValue(variableName);
    if (!resourceRegistryOidPattern.test(value)) {
        throw new EnvironmentConfigurationError(
            variableName,
            "Expected a Bulgarian resource registry object identifier beginning with 2.16.100.",
        );
    }
    return value;
}

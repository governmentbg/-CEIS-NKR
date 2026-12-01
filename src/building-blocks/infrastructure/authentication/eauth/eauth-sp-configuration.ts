import "server-only";

import { createPrivateKey, X509Certificate } from "node:crypto";
import {
    EnvironmentConfigurationError,
    type EnvironmentVariableName,
    environmentVariableNames,
    getOptionalEnvironmentValue,
    getRequiredEnvironmentValue,
} from "../../environment";

export type EauthCredential = {
    readonly certificate: string;
    readonly privateKey: string;
};

export type EauthSpContact = {
    readonly company: string;
    readonly contactType: "support" | "technical";
    readonly email: string;
    readonly givenName: string;
    readonly surname: string;
};

type ContactVariableNames = Record<
    "company" | "email" | "givenName" | "surname",
    EnvironmentVariableName
>;

export type EauthSpConfiguration = {
    readonly assertionConsumerServiceUrl: string;
    readonly contacts: readonly EauthSpContact[];
    readonly encryption: EauthCredential | null;
    readonly metadataSigning: EauthCredential | null;
    readonly organizationUrl: string;
    readonly signing: EauthCredential | null;
    readonly spEntityId: string;
};

export function getEauthSpConfiguration(): EauthSpConfiguration {
    const appBaseUrl = new URL(
        getRequiredEnvironmentValue(environmentVariableNames.appBaseUrl),
    );

    if (
        !["http:", "https:"].includes(appBaseUrl.protocol) ||
        appBaseUrl.username ||
        appBaseUrl.password
    ) {
        throw new EnvironmentConfigurationError(
            environmentVariableNames.appBaseUrl,
            "Expected an HTTP(S) application URL without credentials.",
        );
    }

    return {
        assertionConsumerServiceUrl: new URL(
            "/api/auth/eauth/callback",
            appBaseUrl,
        ).toString(),
        spEntityId:
            getOptionalEnvironmentValue(
                environmentVariableNames.eauthSpEntityId,
            ) ?? new URL("/api/auth/eauth/metadata", appBaseUrl).toString(),
        signing: readCredential(
            environmentVariableNames.eauthSpSigningCertificate,
            environmentVariableNames.eauthSpSigningPrivateKey,
        ),
        encryption: readCredential(
            environmentVariableNames.eauthSpEncryptionCertificate,
            environmentVariableNames.eauthSpEncryptionPrivateKey,
        ),
        metadataSigning: readCredential(
            environmentVariableNames.eauthSpMetadataSigningCertificate,
            environmentVariableNames.eauthSpMetadataSigningPrivateKey,
        ),
        contacts: readContacts(),
        organizationUrl: readOrganizationUrl(appBaseUrl),
    };
}

export function toBase64Certificate(rawCertificate: string): string {
    return rawCertificate
        .replaceAll(String.raw`\n`, "\n")
        .replaceAll(/-----(BEGIN|END) CERTIFICATE-----/g, "")
        .replaceAll(/\s+/g, "");
}

export function toPemCertificate(base64Certificate: string): string {
    return [
        "-----BEGIN CERTIFICATE-----",
        ...(base64Certificate.match(/.{1,64}/g) ?? []),
        "-----END CERTIFICATE-----",
        "",
    ].join("\n");
}

function readCredential(
    certificateVariableName: EnvironmentVariableName,
    privateKeyVariableName: EnvironmentVariableName,
): EauthCredential | null {
    const rawCertificate = getOptionalEnvironmentValue(certificateVariableName);
    const rawPrivateKey = getOptionalEnvironmentValue(privateKeyVariableName);

    if (!rawCertificate && !rawPrivateKey) return null;
    if (!rawCertificate) {
        throw new EnvironmentConfigurationError(
            certificateVariableName,
            `${certificateVariableName} is required when ${privateKeyVariableName} is set.`,
        );
    }
    if (!rawPrivateKey) {
        throw new EnvironmentConfigurationError(
            privateKeyVariableName,
            `${privateKeyVariableName} is required when ${certificateVariableName} is set.`,
        );
    }

    const certificate = toBase64Certificate(rawCertificate);
    const privateKey = rawPrivateKey.replaceAll(String.raw`\n`, "\n").trim();

    try {
        const x509 = new X509Certificate(toPemCertificate(certificate));
        const key = createPrivateKey(privateKey);
        if (
            key.asymmetricKeyType !== "rsa" ||
            (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048 ||
            !x509.checkPrivateKey(key)
        ) {
            throw new Error("Invalid key pair");
        }
    } catch {
        throw new EnvironmentConfigurationError(
            certificateVariableName,
            "Expected a valid X.509 certificate and matching RSA private key of at least 2048 bits.",
        );
    }

    return { certificate, privateKey };
}

function readContacts(): readonly EauthSpContact[] {
    return [
        readContact("support", {
            company: environmentVariableNames.eauthSpSupportContactCompany,
            email: environmentVariableNames.eauthSpSupportContactEmail,
            givenName: environmentVariableNames.eauthSpSupportContactGivenName,
            surname: environmentVariableNames.eauthSpSupportContactSurname,
        }),
        readContact("technical", {
            company: environmentVariableNames.eauthSpTechnicalContactCompany,
            email: environmentVariableNames.eauthSpTechnicalContactEmail,
            givenName:
                environmentVariableNames.eauthSpTechnicalContactGivenName,
            surname: environmentVariableNames.eauthSpTechnicalContactSurname,
        }),
    ].filter((contact) => contact !== null);
}

function readContact(
    contactType: EauthSpContact["contactType"],
    variableNames: ContactVariableNames,
): EauthSpContact | null {
    const isConfigured = Object.values(variableNames).some((variableName) =>
        getOptionalEnvironmentValue(variableName),
    );

    if (!isConfigured) return null;

    return {
        company: getRequiredEnvironmentValue(variableNames.company),
        contactType,
        email: getRequiredEnvironmentValue(variableNames.email),
        givenName: getRequiredEnvironmentValue(variableNames.givenName),
        surname: getRequiredEnvironmentValue(variableNames.surname),
    };
}

function readOrganizationUrl(appBaseUrl: URL): string {
    const value = getOptionalEnvironmentValue(
        environmentVariableNames.eauthSpOrganizationUrl,
    );

    if (!value) return appBaseUrl.toString();

    try {
        const url = new URL(value);
        if (!["http:", "https:"].includes(url.protocol)) {
            throw new Error("Unsupported protocol");
        }

        return url.toString();
    } catch {
        throw new EnvironmentConfigurationError(
            environmentVariableNames.eauthSpOrganizationUrl,
            "Expected an absolute HTTP(S) URL.",
        );
    }
}

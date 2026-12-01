import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import {
    getEauthSpConfiguration,
    toPemCertificate,
} from "../../eauth-sp-configuration";
import {
    createSelfSignedTestCertificate,
    type TestCertificate,
} from "../test-certificates";
import { createTestIdpMetadata } from "../test-idp-metadata";

let certificate: TestCertificate;
let metadataSigner: TestCertificate;
let getConfiguration: typeof import("../../eauth-configuration").getEauthConfiguration;
let isConfigured: typeof import("../../eauth-configuration").isEauthConfigured;
const idpEntityId = "https://idp.example.test";
const appBaseUrl = "http://localhost:3000";
const fetchMetadata = vi.fn<typeof fetch>();

beforeAll(() => {
    certificate = createSelfSignedTestCertificate("configuration-test");
    metadataSigner = createSelfSignedTestCertificate("metadata-signer");
});
beforeEach(async () => {
    vi.resetModules();
    fetchMetadata.mockReset();
    vi.stubGlobal("fetch", fetchMetadata);
    for (const name of [
        "EAUTH_IDP_METADATA_SIGNING_CERTIFICATES",
        "EAUTH_SP_ENTITY_ID",
        "EAUTH_SP_ENCRYPTION_CERTIFICATE",
        "EAUTH_SP_ENCRYPTION_PRIVATE_KEY",
    ])
        vi.stubEnv(name, undefined);
    vi.stubEnv("APP_BASE_URL", appBaseUrl);
    vi.stubEnv("EAUTH_IDP_METADATA_URL", `${idpEntityId}/metadata`);
    vi.stubEnv("EAUTH_SP_SIGNING_CERTIFICATE", certificate.base64Certificate);
    vi.stubEnv("EAUTH_SP_SIGNING_PRIVATE_KEY", certificate.privateKeyPem);
    vi.stubEnv("EAUTH_LEVEL_OF_ASSURANCE", "LOW");
    vi.stubEnv("EAUTH_SERVICE_OID", "2.16.100.1.1.1.1.3574.1.1.24");
    vi.stubEnv("EAUTH_PROVIDER_OID", "2.16.100.1.1.1.1.3574");
    fetchMetadata.mockImplementation(
        async () =>
            new Response(
                createTestIdpMetadata({
                    certificates: [certificate],
                    idpEntityId,
                }),
                { headers: { "content-type": "application/xml" } },
            ),
    );
    const configuration = await import("../../eauth-configuration");
    getConfiguration = configuration.getEauthConfiguration;
    isConfigured = configuration.isEauthConfigured;
});
afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe("getEauthConfiguration", () => {
    describe("success", () => {
        it("derives IdP values from metadata and SP endpoints from the application URL", async () => {
            // Arrange
            vi.stubEnv("EAUTH_IDP_ENTITY_ID", "https://obsolete.example.test");
            vi.stubEnv(
                "EAUTH_SINGLE_SIGN_ON_SERVICE_URL",
                "https://obsolete.example.test/sso",
            );
            vi.stubEnv("EAUTH_IDP_SIGNING_CERTIFICATES", "obsolete");
            // Act
            const result = await getConfiguration();
            // Assert
            expect(result).toMatchObject({
                idpEntityId,
                idpSigningCertificates: [certificate.base64Certificate],
                singleSignOnServiceUrl: `${idpEntityId}/SingleSignOnService`,
                spEntityId: `${appBaseUrl}/api/auth/eauth/metadata`,
                assertionConsumerServiceUrl: `${appBaseUrl}/api/auth/eauth/callback`,
            });
        });
        it("keeps the Docker-reachable entity ID and browser-reachable callback separate", async () => {
            // Arrange
            const spEntityId =
                "http://host.docker.internal:3000/api/auth/eauth/metadata";
            vi.stubEnv("EAUTH_SP_ENTITY_ID", spEntityId);
            // Act
            const result = await getConfiguration();
            // Assert
            expect(result.spEntityId).toBe(spEntityId);
            expect(result.assertionConsumerServiceUrl).toBe(
                `${appBaseUrl}/api/auth/eauth/callback`,
            );
        });
        it("normalizes escaped signing and encryption credentials", async () => {
            // Arrange
            const escapedKey = certificate.privateKeyPem.replace(/\n/g, "\\n");
            vi.stubEnv("EAUTH_SP_SIGNING_PRIVATE_KEY", escapedKey);
            vi.stubEnv(
                "EAUTH_SP_ENCRYPTION_CERTIFICATE",
                certificate.pemCertificate.replace(/\n/g, "\\n"),
            );
            vi.stubEnv("EAUTH_SP_ENCRYPTION_PRIVATE_KEY", escapedKey);
            // Act
            const result = await getConfiguration();
            // Assert
            expect(result.encryption).toEqual(result.signing);
            expect(result.signing?.certificate).toBe(
                certificate.base64Certificate,
            );
            expect(result.signing?.privateKey).toBe(
                certificate.privateKeyPem.trim(),
            );
        });
        it("verifies the IdP metadata against any of the pinned signing certificates", async () => {
            // Arrange
            vi.stubEnv(
                "EAUTH_IDP_METADATA_SIGNING_CERTIFICATES",
                `${certificate.pemCertificate},${metadataSigner.base64Certificate}`,
            );
            fetchMetadata.mockImplementation(
                async () =>
                    new Response(
                        createTestIdpMetadata({
                            certificates: [certificate],
                            idpEntityId,
                            signer: metadataSigner,
                        }),
                        { headers: { "content-type": "application/xml" } },
                    ),
            );
            // Act
            const result = await getConfiguration();
            // Assert
            expect(result.idpEntityId).toBe(idpEntityId);
            expect(result.idpSigningCertificates).toEqual([
                certificate.base64Certificate,
            ]);
        });
        it.each(["LOW", "SUBSTANTIAL", "HIGH"])(
            "accepts the %s level of assurance",
            async (level) => {
                // Arrange
                vi.stubEnv("EAUTH_LEVEL_OF_ASSURANCE", level);
                // Act
                const result = await getConfiguration();
                // Assert
                expect(result.levelOfAssurance).toBe(level);
            },
        );
    });
    describe("failure", () => {
        it.each([
            "EAUTH_IDP_METADATA_URL",
            "EAUTH_SP_SIGNING_PRIVATE_KEY",
            "EAUTH_SP_SIGNING_CERTIFICATE",
            "EAUTH_SERVICE_OID",
            "EAUTH_PROVIDER_OID",
        ])("rejects a missing %s", async (name) => {
            // Arrange
            vi.stubEnv(name, undefined);
            // Act
            const result = getConfiguration();
            // Assert
            await expect(result).rejects.toThrow(name);
            expect(fetchMetadata).not.toHaveBeenCalled();
        });
        it("rejects unsigned IdP metadata when a signing certificate is pinned", async () => {
            // Arrange
            vi.stubEnv(
                "EAUTH_IDP_METADATA_SIGNING_CERTIFICATES",
                metadataSigner.base64Certificate,
            );
            // Act
            const result = getConfiguration();
            // Assert
            await expect(result).rejects.toThrow(
                "Expected signed eAuth IdP metadata",
            );
        });
        it("rejects a pinned signing certificate list with an entry that is not a certificate", async () => {
            // Arrange
            vi.stubEnv(
                "EAUTH_IDP_METADATA_SIGNING_CERTIFICATES",
                `${metadataSigner.base64Certificate},not-a-certificate`,
            );
            // Act
            const result = getConfiguration();
            // Assert
            await expect(result).rejects.toThrow("X.509 certificate");
            expect(fetchMetadata).not.toHaveBeenCalled();
        });
        it("rejects invalid OIDs", async () => {
            // Arrange
            vi.stubEnv("EAUTH_SERVICE_OID", "1.3.6.1.4.1");
            // Act
            const result = getConfiguration();
            // Assert
            await expect(result).rejects.toThrow(
                "resource registry object identifier",
            );
        });
        it("rejects an assurance URI instead of its enum", async () => {
            // Arrange
            vi.stubEnv(
                "EAUTH_LEVEL_OF_ASSURANCE",
                "urn:egov:bg:eauth:2.0:levelofassurance:low",
            );
            // Act
            const result = getConfiguration();
            // Assert
            await expect(result).rejects.toThrow(
                "Expected one of LOW, SUBSTANTIAL, HIGH",
            );
        });
        it("rejects a certificate that does not match its private key", async () => {
            // Arrange
            vi.stubEnv(
                "EAUTH_SP_SIGNING_PRIVATE_KEY",
                createSelfSignedTestCertificate("wrong-key").privateKeyPem,
            );
            // Act
            const result = getConfiguration();
            // Assert
            await expect(result).rejects.toThrow("matching RSA private key");
        });
        it("rejects an encryption certificate without its private key", async () => {
            // Arrange
            vi.stubEnv(
                "EAUTH_SP_ENCRYPTION_CERTIFICATE",
                certificate.base64Certificate,
            );
            // Act
            const result = getConfiguration();
            // Assert
            await expect(result).rejects.toThrow(
                "EAUTH_SP_ENCRYPTION_PRIVATE_KEY",
            );
        });
    });
});

describe("getEauthSpConfiguration", () => {
    describe("success", () => {
        it("loads SP settings without IdP settings or a network request", () => {
            // Arrange
            for (const name of [
                "EAUTH_IDP_METADATA_URL",
                "EAUTH_SERVICE_OID",
                "EAUTH_PROVIDER_OID",
                "EAUTH_LEVEL_OF_ASSURANCE",
            ])
                vi.stubEnv(name, undefined);
            vi.stubEnv("AUTH_MODE", "development");
            // Act
            const result = getEauthSpConfiguration();
            // Assert
            expect(result.spEntityId).toBe(
                `${appBaseUrl}/api/auth/eauth/metadata`,
            );
            expect(result.signing?.certificate).toBe(
                certificate.base64Certificate,
            );
            expect(fetchMetadata).not.toHaveBeenCalled();
        });
        it("reads a fully configured support contact", () => {
            // Arrange
            const email = "support@example.test";
            vi.stubEnv("EAUTH_SP_SUPPORT_CONTACT_COMPANY", "Support Company");
            vi.stubEnv("EAUTH_SP_SUPPORT_CONTACT_GIVEN_NAME", "Sara");
            vi.stubEnv("EAUTH_SP_SUPPORT_CONTACT_SURNAME", "Support");
            vi.stubEnv("EAUTH_SP_SUPPORT_CONTACT_EMAIL", email);
            // Act
            const result = getEauthSpConfiguration();
            // Assert
            expect(result.contacts).toEqual([
                {
                    company: "Support Company",
                    contactType: "support",
                    email,
                    givenName: "Sara",
                    surname: "Support",
                },
            ]);
        });
    });
    describe("failure", () => {
        it("rejects a metadata signing certificate without its private key", () => {
            // Arrange
            vi.stubEnv(
                "EAUTH_SP_METADATA_SIGNING_CERTIFICATE",
                certificate.base64Certificate,
            );
            // Act
            const act = () => getEauthSpConfiguration();
            // Assert
            expect(act).toThrow("EAUTH_SP_METADATA_SIGNING_PRIVATE_KEY");
        });
        it("rejects a relative organization URL", () => {
            // Arrange
            vi.stubEnv("EAUTH_SP_ORGANIZATION_URL", "/about");
            // Act
            const act = () => getEauthSpConfiguration();
            // Assert
            expect(act).toThrow("Expected an absolute HTTP(S) URL");
        });
        it("rejects a support contact missing its email address", () => {
            // Arrange
            vi.stubEnv("EAUTH_SP_SUPPORT_CONTACT_COMPANY", "Support Company");
            vi.stubEnv("EAUTH_SP_SUPPORT_CONTACT_GIVEN_NAME", "Sara");
            vi.stubEnv("EAUTH_SP_SUPPORT_CONTACT_SURNAME", "Support");
            // Act
            const act = () => getEauthSpConfiguration();
            // Assert
            expect(act).toThrow("EAUTH_SP_SUPPORT_CONTACT_EMAIL");
        });

        it("rejects an application URL with credentials", () => {
            // Arrange
            const appBaseUrlWithCredentials =
                "http://user:secret@localhost:3000";
            vi.stubEnv("APP_BASE_URL", appBaseUrlWithCredentials);

            // Act
            const act = () => getEauthSpConfiguration();

            // Assert
            expect(act).toThrow("Expected an HTTP(S) application URL");
        });

        it("rejects an application URL that is not HTTP(S)", () => {
            // Arrange
            const appBaseUrlWithFtp = "ftp://localhost:3000";
            vi.stubEnv("APP_BASE_URL", appBaseUrlWithFtp);

            // Act
            const act = () => getEauthSpConfiguration();

            // Assert
            expect(act).toThrow("Expected an HTTP(S) application URL");
        });

        it("rejects an organization URL that is not HTTP(S)", () => {
            // Arrange
            vi.stubEnv("EAUTH_SP_ORGANIZATION_URL", "ftp://example.test/about");

            // Act
            const act = () => getEauthSpConfiguration();

            // Assert
            expect(act).toThrow("Expected an absolute HTTP(S) URL");
        });
    });
});

describe("isEauthConfigured", () => {
    describe("success", () => {
        it("returns true without contacting the IdP when the local settings are complete", () => {
            // Arrange
            fetchMetadata.mockRejectedValue(new Error("IdP unavailable"));
            // Act
            const result = isConfigured();
            // Assert
            expect(result).toBe(true);
            expect(fetchMetadata).not.toHaveBeenCalled();
        });
        it("returns false when the metadata URL is missing", () => {
            // Arrange
            vi.stubEnv("EAUTH_IDP_METADATA_URL", undefined);
            // Act
            const result = isConfigured();
            // Assert
            expect(result).toBe(false);
        });
        it("returns false when no signing credential is configured", () => {
            // Arrange
            vi.stubEnv("EAUTH_SP_SIGNING_CERTIFICATE", undefined);
            vi.stubEnv("EAUTH_SP_SIGNING_PRIVATE_KEY", undefined);
            // Act
            const result = isConfigured();
            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("toPemCertificate", () => {
    describe("success", () => {
        it("wraps the certificate body into 64-character lines", () => {
            // Arrange
            const body = "A".repeat(100);
            // Act
            const result = toPemCertificate(body);
            // Assert
            expect(result).toBe(
                `-----BEGIN CERTIFICATE-----\n${"A".repeat(64)}\n${"A".repeat(36)}\n-----END CERTIFICATE-----\n`,
            );
        });
        it("returns a certificate block without a body for an empty certificate", () => {
            // Arrange
            const body = "";
            // Act
            const result = toPemCertificate(body);
            // Assert
            expect(result).toBe(
                "-----BEGIN CERTIFICATE-----\n-----END CERTIFICATE-----\n",
            );
        });
    });
});

import { beforeAll, describe, expect, it } from "vitest";

import type { EauthConfiguration } from "../../eauth-configuration";
import {
    eauthResponseRejectionReasons,
    extractEauthResponseRequestId,
    validateEauthResponse,
} from "../../eauth-response";
import {
    createSelfSignedTestCertificate,
    type TestCertificate,
} from "../test-certificates";
import {
    createEncodedEauthResponse,
    samlResponderStatusCode,
} from "../test-saml-responses";

const idpEntityId = "http://localhost:8480";
const spEntityId = "http://localhost:3100/api/auth/eauth/metadata";
const assertionConsumerServiceUrl =
    "http://localhost:3100/api/auth/eauth/callback";
const requestId = "ARQ000000000000000000000000000001";

let certificate: TestCertificate;
let encryptionCertificate: TestCertificate;
let configuration: EauthConfiguration;

beforeAll(() => {
    certificate = createSelfSignedTestCertificate("eauth-test-idp");
    encryptionCertificate = createSelfSignedTestCertificate(
        "eauth-sp-encryption",
    );
    configuration = {
        assertionConsumerServiceUrl,
        contacts: [],
        encryption: null,
        idpEntityId,
        idpSigningCertificates: [certificate.base64Certificate],
        levelOfAssurance: "LOW",
        metadataSigning: null,
        organizationUrl: "http://localhost:3100/",
        providerOid: "2.16.100.1.1.1.1.3574",
        serviceOid: "2.16.100.1.1.1.1.3574.1.1.24",
        signing: null,
        singleSignOnServiceUrl: `${idpEntityId}/SingleSignOnService`,
        spEntityId,
    };
});

function createResponse(
    overrides: Partial<Parameters<typeof createEncodedEauthResponse>[0]> = {},
): string {
    return createEncodedEauthResponse({
        audience: spEntityId,
        destination: assertionConsumerServiceUrl,
        idpEntityId,
        privateKeyPem: certificate.privateKeyPem,
        requestId,
        ...overrides,
    });
}

describe("extractEauthResponseRequestId", () => {
    describe("success", () => {
        it("reads the InResponseTo of the response element", () => {
            // Arrange
            const encodedResponse = createResponse();

            // Act
            const result = extractEauthResponseRequestId(encodedResponse);

            // Assert
            expect(result).toBe(requestId);
        });

        it("returns null for a payload that is not a SAML response", () => {
            // Arrange
            const encodedResponse = Buffer.from(
                "<html><body>not saml</body></html>",
                "utf8",
            ).toString("base64");

            // Act
            const result = extractEauthResponseRequestId(encodedResponse);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("validateEauthResponse", () => {
    describe("success", () => {
        it("decrypts an AES-128 and RSA-OAEP assertion and validates its signature", async () => {
            // Arrange
            const encodedResponse = createResponse({
                encryptionCertificatePem: encryptionCertificate.pemCertificate,
            });
            // Act
            const result = await validateEauthResponse({
                configuration: {
                    ...configuration,
                    encryption: {
                        certificate: encryptionCertificate.base64Certificate,
                        privateKey: encryptionCertificate.privateKeyPem,
                    },
                },
                encodedSamlResponse: encodedResponse,
                requestId,
            });
            // Assert
            expect(result.personIdentifier).toBe("PNOBG-1010101010");
            expect(Buffer.from(encodedResponse, "base64").toString()).toContain(
                "EncryptedAssertion",
            );
            expect(
                Buffer.from(encodedResponse, "base64").toString(),
            ).not.toContain("PNOBG-");
        });
        it("returns the person of an RSA-SHA1 signed assertion", async () => {
            // Arrange
            const personIdentifier = "PNOBG-1010101010";
            const personName = "Иван Иванов Петров";
            const email = "ivan@example.invalid";
            const phone = "+359888123456";
            const encodedResponse = createResponse({
                email,
                personIdentifier,
                personName,
                phone,
            });

            // Act
            const result = await validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            expect(result).toEqual({
                email,
                personIdentifier,
                personName,
                phone,
            });
        });

        it("returns a null email when eAuth omitted the attribute", async () => {
            // Arrange
            const encodedResponse = createResponse({ email: null });

            // Act
            const result = await validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            expect(result.email).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a decrypted assertion without a signature", async () => {
            // Arrange
            const encodedResponse = createResponse({
                encryptionCertificatePem: encryptionCertificate.pemCertificate,
                isSigned: false,
            });
            // Act
            const result = validateEauthResponse({
                configuration: {
                    ...configuration,
                    encryption: {
                        certificate: encryptionCertificate.base64Certificate,
                        privateKey: encryptionCertificate.privateKeyPem,
                    },
                },
                encodedSamlResponse: encodedResponse,
                requestId,
            });
            // Assert
            await expect(result).rejects.toThrow();
        });
        it("rejects an encrypted assertion when the private key is missing", async () => {
            // Arrange
            const encodedResponse = createResponse({
                encryptionCertificatePem: encryptionCertificate.pemCertificate,
            });
            // Act
            const result = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });
            // Assert
            await expect(result).rejects.toThrow();
        });
        it("rejects an encrypted assertion addressed to another SP key", async () => {
            // Arrange
            const encodedResponse = createResponse({
                encryptionCertificatePem: certificate.pemCertificate,
            });
            // Act
            const result = validateEauthResponse({
                configuration: {
                    ...configuration,
                    encryption: {
                        certificate: encryptionCertificate.base64Certificate,
                        privateKey: encryptionCertificate.privateKeyPem,
                    },
                },
                encodedSamlResponse: encodedResponse,
                requestId,
            });
            // Assert
            await expect(result).rejects.toThrow();
        });
        it("rejects an unsigned assertion", async () => {
            // Arrange
            const encodedResponse = createResponse({ isSigned: false });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toThrow();
        });

        it("rejects an assertion signed by another key", async () => {
            // Arrange
            const otherCertificate =
                createSelfSignedTestCertificate("other-idp");
            const encodedResponse = createResponse({
                privateKeyPem: otherCertificate.privateKeyPem,
            });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toThrow();
        });

        it("rejects a response answering a different request", async () => {
            // Arrange
            const encodedResponse = createResponse({
                requestId: "ARQ000000000000000000000000000002",
            });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toThrow();
        });

        it("rejects an assertion issued for another audience", async () => {
            // Arrange
            const encodedResponse = createResponse({
                audience: "https://another-service-provider.example.bg",
            });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toThrow();
        });

        it("rejects an assertion issued for another assertion consumer service", async () => {
            // Arrange
            const encodedResponse = createResponse({
                recipient:
                    "https://another-service-provider.example.bg/callback",
            });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toThrow(
                expect.objectContaining({
                    reason: eauthResponseRejectionReasons.assertionForAnotherService,
                }),
            );
        });

        it("rejects an assertion whose conditions have expired", async () => {
            // Arrange
            const encodedResponse = createResponse({
                issueInstant: new Date(Date.now() - 30 * 60 * 1000),
            });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toThrow();
        });

        it("reports a response without a readable status code as an unknown status", async () => {
            // Arrange
            const encodedResponse = createResponse({ statusCode: "" });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toMatchObject({
                message: 'The eAuth response reported status "unknown".',
                reason: eauthResponseRejectionReasons.reportedFailureStatus,
            });
        });

        it("reports a cancelled authentication as a provider failure status", async () => {
            // Arrange
            const encodedResponse = createResponse({
                statusCode: samlResponderStatusCode,
            });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toMatchObject({
                reason: eauthResponseRejectionReasons.reportedFailureStatus,
            });
        });

        it("reports a status-only cancellation response as a provider failure status", async () => {
            // Arrange
            const encodedResponse = createResponse({
                hasAssertion: false,
                statusCode: samlResponderStatusCode,
            });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toMatchObject({
                reason: eauthResponseRejectionReasons.reportedFailureStatus,
            });
        });

        it("rejects an assertion issued by another identity provider", async () => {
            // Arrange
            const encodedResponse = createResponse({
                idpEntityId: "http://impostor.example.bg",
            });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toThrow();
        });

        it("rejects an assertion without a person identifier", async () => {
            // Arrange
            const encodedResponse = createResponse({ personIdentifier: "" });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toMatchObject({
                reason: eauthResponseRejectionReasons.missingPersonIdentifier,
            });
        });

        it("rejects an assertion whose person name is only whitespace", async () => {
            // Arrange
            const encodedResponse = createResponse({ personName: "   " });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toMatchObject({
                reason: eauthResponseRejectionReasons.invalidAssertion,
            });
        });

        it("treats a blank first value of a repeated person name as missing", async () => {
            // Arrange
            const encodedResponse = createResponse({
                personName: "   ",
                repeatedPersonName: "Петър Петров",
            });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toMatchObject({
                reason: eauthResponseRejectionReasons.invalidAssertion,
            });
        });

        it("rejects an assertion whose subject confirmation names no recipient", async () => {
            // Arrange
            const encodedResponse = createResponse({ recipient: null });

            // Act
            const act = validateEauthResponse({
                configuration,
                encodedSamlResponse: encodedResponse,
                requestId,
            });

            // Assert
            await expect(act).rejects.toMatchObject({
                reason: eauthResponseRejectionReasons.assertionForAnotherService,
            });
        });
    });
});

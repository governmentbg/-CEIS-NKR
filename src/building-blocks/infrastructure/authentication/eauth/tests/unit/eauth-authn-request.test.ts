import { describe, expect, it } from "vitest";
import { SignedXml } from "xml-crypto";

import { createEauthAuthnRequest } from "../../eauth-authn-request";
import type { EauthConfiguration } from "../../eauth-configuration";
import { createSelfSignedTestCertificate } from "../test-certificates";

const baseConfiguration: EauthConfiguration = {
    assertionConsumerServiceUrl:
        "http://localhost:3100/api/auth/eauth/callback",
    contacts: [],
    encryption: null,
    idpEntityId: "http://localhost:8480",
    idpSigningCertificates: ["MIIC"],
    levelOfAssurance: "LOW",
    metadataSigning: null,
    organizationUrl: "http://localhost:3100/",
    providerOid: "2.16.100.1.1.1.1.3574",
    serviceOid: "2.16.100.1.1.1.1.3574.1.1.24",
    signing: null,
    singleSignOnServiceUrl: "http://localhost:8480/SingleSignOnService",
    spEntityId: "http://localhost:3100/api/auth/eauth/metadata",
};

const issueInstant = new Date("2026-08-24T08:29:41.123Z");

describe("createEauthAuthnRequest", () => {
    describe("success", () => {
        it("puts RequestedService first inside Extensions", () => {
            // Arrange
            const configuration = baseConfiguration;

            // Act
            const request = createEauthAuthnRequest({
                configuration,
                issueInstant,
            });

            // Assert
            expect(request.xml).toContain(
                "<samlp:Extensions><egovbga:RequestedService>",
            );
        });

        it("carries the configured service, provider and level of assurance", () => {
            // Arrange
            const configuration = baseConfiguration;

            // Act
            const request = createEauthAuthnRequest({
                configuration,
                issueInstant,
            });

            // Assert
            expect(request.xml).toContain(
                `<egovbga:Service>${configuration.serviceOid}</egovbga:Service>`,
            );
            expect(request.xml).toContain(
                `<egovbga:Provider>${configuration.providerOid}</egovbga:Provider>`,
            );
            expect(request.xml).toContain(
                "<egovbga:LevelOfAssurance>LOW</egovbga:LevelOfAssurance>",
            );
        });

        it("addresses the single sign-on service and its own callback", () => {
            // Arrange
            const configuration = baseConfiguration;

            // Act
            const request = createEauthAuthnRequest({
                configuration,
                issueInstant,
            });

            // Assert
            expect(request.xml).toContain(
                `Destination="${configuration.singleSignOnServiceUrl}"`,
            );
            expect(request.xml).toContain(
                `AssertionConsumerServiceURL="${configuration.assertionConsumerServiceUrl}"`,
            );
            expect(request.xml).toContain(
                `<saml2:Issuer>${configuration.spEntityId}</saml2:Issuer>`,
            );
        });

        it("issues a second-precision instant and an id usable as an XML name", () => {
            // Arrange
            const configuration = baseConfiguration;

            // Act
            const request = createEauthAuthnRequest({
                configuration,
                issueInstant,
            });

            // Assert
            expect(request.xml).toContain(
                'IssueInstant="2026-08-24T08:29:41Z"',
            );
            expect(request.id).toMatch(/^ARQ[0-9a-f]{32}$/);
            expect(request.xml).toContain(`ID="${request.id}"`);
        });

        it("asks for the email attribute as required", () => {
            // Arrange
            const configuration = baseConfiguration;

            // Act
            const request = createEauthAuthnRequest({
                configuration,
                issueInstant,
            });

            // Assert
            expect(request.xml).toContain(
                'Name="urn:egov:bg:eauth:2.0:attributes:email" NameFormat="urn:oasis:names:tc:SAML:2.0:attrname-format:uri" FriendlyName="email" isRequired="true"',
            );
        });

        it("asks the identity provider to authenticate afresh even when it holds a session", () => {
            // Arrange
            const configuration = baseConfiguration;

            // Act
            const request = createEauthAuthnRequest({
                configuration,
                issueInstant,
            });

            // Assert
            expect(request.xml).toContain(' ForceAuthn="true"');
        });

        it("allows the identity provider to create a name identifier, after Extensions", () => {
            // Arrange
            const configuration = baseConfiguration;

            // Act
            const request = createEauthAuthnRequest({
                configuration,
                issueInstant,
            });

            // Assert
            expect(request.xml).toContain(
                '</samlp:Extensions><samlp:NameIDPolicy AllowCreate="true"/></samlp:AuthnRequest>',
            );
        });

        it("encodes the request for the HTTP-POST binding", () => {
            // Arrange
            const configuration = baseConfiguration;

            // Act
            const request = createEauthAuthnRequest({
                configuration,
                issueInstant,
            });

            // Assert
            expect(
                Buffer.from(request.encodedValue, "base64").toString("utf8"),
            ).toBe(request.xml);
        });

        it("leaves the request unsigned when no signing credential is configured", () => {
            // Arrange
            const configuration = baseConfiguration;

            // Act
            const request = createEauthAuthnRequest({
                configuration,
                issueInstant,
            });

            // Assert
            expect(request.xml).not.toContain("Signature");
        });

        it("signs the request between Issuer and Extensions when a credential is configured", () => {
            // Arrange
            const certificate = createSelfSignedTestCertificate("nkr-test-sp");
            const configuration: EauthConfiguration = {
                ...baseConfiguration,
                signing: {
                    certificate: certificate.base64Certificate,
                    privateKey: certificate.privateKeyPem,
                },
            };

            // Act
            const request = createEauthAuthnRequest({
                configuration,
                issueInstant,
            });

            // Assert
            const signature = /<ds:Signature[\s\S]*<\/ds:Signature>/.exec(
                request.xml,
            );
            // No idAttribute override: xml-crypto already looks up "ID" and
            // adding it again makes the reference match the same element twice.
            const verifier = new SignedXml({
                publicCert: certificate.pemCertificate,
            });
            verifier.loadSignature(signature?.[0] ?? "");

            expect(verifier.checkSignature(request.xml)).toBe(true);
            expect(request.xml).toMatch(
                /<\/saml2:Issuer><ds:Signature[\s\S]*<\/ds:Signature><samlp:Extensions>/,
            );
            expect(request.xml).toContain(
                `<ds:X509Certificate>${certificate.base64Certificate}</ds:X509Certificate>`,
            );
        });
    });
});

import { DOMParser } from "@xmldom/xmldom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SignedXml } from "xml-crypto";
import { GET } from "@/app/(public)/api/auth/eauth/metadata/route";
import {
    createSelfSignedTestCertificate,
    type TestCertificate,
} from "../test-certificates";

const metadataNamespace = "urn:oasis:names:tc:SAML:2.0:metadata";
const signatureNamespace = "http://www.w3.org/2000/09/xmldsig#";
const appBaseUrl = "http://localhost:3000";
const spEntityId = "http://host.docker.internal:3000/api/auth/eauth/metadata";
const supportContact = {
    company: "Support Company",
    email: "support@example.test",
    givenName: "Sara",
    surname: "Support",
};
const technicalContact = {
    company: "Technical Company",
    email: "technical@example.test",
    givenName: "Teo",
    surname: "Technical",
};

let signing: TestCertificate;
let encryption: TestCertificate;
let metadataSigning: TestCertificate;

beforeAll(() => {
    signing = createSelfSignedTestCertificate("sp-signing");
    encryption = createSelfSignedTestCertificate("sp-encryption");
    metadataSigning = createSelfSignedTestCertificate("sp-metadata-signing");
});
afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

function stubEnvironment({
    mode = "saml",
    organizationUrl,
    withContacts = true,
    withMetadataSigning = true,
    withSigning = true,
    withEncryption = true,
}: {
    mode?: string;
    organizationUrl?: string;
    withContacts?: boolean;
    withMetadataSigning?: boolean;
    withSigning?: boolean;
    withEncryption?: boolean;
} = {}) {
    vi.stubEnv("AUTH_MODE", mode);
    vi.stubEnv("APP_BASE_URL", appBaseUrl);
    vi.stubEnv("EAUTH_SP_ENTITY_ID", spEntityId);
    vi.stubEnv("EAUTH_SP_ORGANIZATION_URL", organizationUrl);
    vi.stubEnv(
        "EAUTH_SP_SIGNING_CERTIFICATE",
        withSigning ? signing.base64Certificate : undefined,
    );
    vi.stubEnv(
        "EAUTH_SP_SIGNING_PRIVATE_KEY",
        withSigning ? signing.privateKeyPem : undefined,
    );
    vi.stubEnv(
        "EAUTH_SP_ENCRYPTION_CERTIFICATE",
        withEncryption ? encryption.base64Certificate : undefined,
    );
    vi.stubEnv(
        "EAUTH_SP_ENCRYPTION_PRIVATE_KEY",
        withEncryption ? encryption.privateKeyPem : undefined,
    );
    vi.stubEnv(
        "EAUTH_SP_METADATA_SIGNING_CERTIFICATE",
        withMetadataSigning ? metadataSigning.base64Certificate : undefined,
    );
    vi.stubEnv(
        "EAUTH_SP_METADATA_SIGNING_PRIVATE_KEY",
        withMetadataSigning ? metadataSigning.privateKeyPem : undefined,
    );
    for (const [prefix, contact] of [
        ["SUPPORT", supportContact],
        ["TECHNICAL", technicalContact],
    ] as const) {
        vi.stubEnv(
            `EAUTH_SP_${prefix}_CONTACT_COMPANY`,
            withContacts ? contact.company : undefined,
        );
        vi.stubEnv(
            `EAUTH_SP_${prefix}_CONTACT_GIVEN_NAME`,
            withContacts ? contact.givenName : undefined,
        );
        vi.stubEnv(
            `EAUTH_SP_${prefix}_CONTACT_SURNAME`,
            withContacts ? contact.surname : undefined,
        );
        vi.stubEnv(
            `EAUTH_SP_${prefix}_CONTACT_EMAIL`,
            withContacts ? contact.email : undefined,
        );
    }
    for (const name of [
        "EAUTH_IDP_METADATA_URL",
        "EAUTH_SERVICE_OID",
        "EAUTH_PROVIDER_OID",
        "EAUTH_LEVEL_OF_ASSURANCE",
    ])
        vi.stubEnv(name, undefined);
}

async function loadMetadata() {
    const response = GET();
    const xml = await response.text();
    const document = new DOMParser().parseFromString(xml, "application/xml");

    return { document, response, xml };
}

function elementChildren(parent: Element): Element[] {
    return Array.from(parent.childNodes).filter(
        (node): node is Element => node.nodeType === 1,
    );
}

function verifySignature(
    xml: string,
    document: Document,
    certificatePem: string,
): boolean {
    const signature = document.getElementsByTagNameNS(
        signatureNamespace,
        "Signature",
    )[0];
    const verifier = new SignedXml({
        getCertFromKeyInfo: () => null,
        publicCert: certificatePem,
    });
    verifier.loadSignature(signature);
    try {
        return verifier.checkSignature(xml);
    } catch {
        return false;
    }
}

function child(parent: Element, localName: string): Element | undefined {
    return parent.getElementsByTagNameNS(metadataNamespace, localName)[0];
}

function childText(parent: Element, localName: string): string | undefined {
    return child(parent, localName)?.textContent ?? undefined;
}

function childLanguage(parent: Element, localName: string): string | null {
    return child(parent, localName)?.getAttribute("xml:lang") ?? null;
}

describe("SP metadata route", () => {
    describe("success", () => {
        it.each(["development", "saml"])(
            "publishes the encryption key before the signing key in %s mode without IdP settings",
            async (mode) => {
                // Arrange
                stubEnvironment({ mode });
                const fetchMetadata = vi.fn();
                vi.stubGlobal("fetch", fetchMetadata);
                // Act
                const { document, response, xml } = await loadMetadata();
                // Assert
                expect(response.status).toBe(200);
                expect(response.headers.get("content-type")).toContain(
                    "application/xml",
                );
                expect(response.headers.get("cache-control")).toBe("no-store");
                expect(document.documentElement.getAttribute("entityID")).toBe(
                    spEntityId,
                );
                const descriptors = Array.from(
                    document.getElementsByTagNameNS(
                        metadataNamespace,
                        "KeyDescriptor",
                    ),
                );
                expect(
                    descriptors.map((descriptor) =>
                        descriptor.getAttribute("use"),
                    ),
                ).toEqual(["encryption", "signing"]);
                expect(descriptors[0].textContent?.replace(/\s/g, "")).toBe(
                    encryption.base64Certificate,
                );
                expect(descriptors[1].textContent?.replace(/\s/g, "")).toBe(
                    signing.base64Certificate,
                );
                expect(xml).toContain('AuthnRequestsSigned="true"');
                expect(xml).toContain('WantAssertionsSigned="true"');
                expect(xml).not.toContain("PRIVATE KEY");
                expect(fetchMetadata).not.toHaveBeenCalled();
            },
        );

        it("signs the document first inside EntityDescriptor in the eAuth standard's form", async () => {
            // Arrange
            stubEnvironment();
            // Act
            const { document, xml } = await loadMetadata();
            // Assert
            const signature = elementChildren(document.documentElement)[0];
            expect(signature.namespaceURI).toBe(signatureNamespace);
            expect(signature.localName).toBe("Signature");
            expect(signature.prefix).toBe("ds");
            expect(
                signature
                    .getElementsByTagNameNS(signatureNamespace, "Reference")[0]
                    .getAttribute("URI"),
            ).toBe(`#${document.documentElement.getAttribute("ID")}`);
            expect(
                signature
                    .getElementsByTagNameNS(
                        signatureNamespace,
                        "SignatureMethod",
                    )[0]
                    .getAttribute("Algorithm"),
            ).toBe("http://www.w3.org/2001/04/xmldsig-more#rsa-sha256");
            expect(
                signature
                    .getElementsByTagNameNS(
                        signatureNamespace,
                        "DigestMethod",
                    )[0]
                    .getAttribute("Algorithm"),
            ).toBe("http://www.w3.org/2001/04/xmlenc#sha256");
            expect(
                Array.from(
                    signature.getElementsByTagNameNS(
                        signatureNamespace,
                        "Transform",
                    ),
                ).map((transform) => transform.getAttribute("Algorithm")),
            ).toEqual([
                "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
                "http://www.w3.org/2001/10/xml-exc-c14n#",
            ]);
            const keyInfoCertificate = signature
                .getElementsByTagNameNS(
                    signatureNamespace,
                    "X509Certificate",
                )[0]
                .textContent?.replace(/\s/g, "");
            expect(keyInfoCertificate).toBe(metadataSigning.base64Certificate);
            expect(keyInfoCertificate).not.toBe(signing.base64Certificate);
            expect(
                verifySignature(xml, document, metadataSigning.pemCertificate),
            ).toBe(true);
            expect(verifySignature(xml, document, signing.pemCertificate)).toBe(
                false,
            );
        });

        it("signs with the signing certificate when no metadata certificate is configured", async () => {
            // Arrange
            stubEnvironment({ withMetadataSigning: false });
            // Act
            const { document, xml } = await loadMetadata();
            // Assert
            const keyInfoCertificate = document
                .getElementsByTagNameNS(
                    signatureNamespace,
                    "X509Certificate",
                )[0]
                .textContent?.replace(/\s/g, "");
            expect(keyInfoCertificate).toBe(signing.base64Certificate);
            expect(verifySignature(xml, document, signing.pemCertificate)).toBe(
                true,
            );
        });

        it("sets validUntil ten years ahead", async () => {
            // Arrange
            vi.useFakeTimers({ toFake: ["Date"] });
            const now = new Date("2026-09-30T10:15:00.000Z");
            vi.setSystemTime(now);
            stubEnvironment();
            // Act
            const { document, xml } = await loadMetadata();
            // Assert
            expect(document.documentElement.getAttribute("validUntil")).toBe(
                "2036-09-30T10:15:00.000Z",
            );
            expect(
                verifySignature(xml, document, metadataSigning.pemCertificate),
            ).toBe(true);
        });

        it("publishes the organization in Bulgarian and English, the persistent name id format and both contacts", async () => {
            // Arrange
            stubEnvironment();
            // Act
            const { document } = await loadMetadata();
            // Assert
            const organization = child(
                document.documentElement,
                "Organization",
            ) as Element;
            expect(childText(organization, "OrganizationName")).toBe("NKR");
            expect(childLanguage(organization, "OrganizationName")).toBe("bg");
            expect(childText(organization, "OrganizationDisplayName")).toBe(
                "NKR",
            );
            expect(childLanguage(organization, "OrganizationDisplayName")).toBe(
                "en",
            );
            expect(childText(organization, "OrganizationURL")).toBe(
                `${appBaseUrl}/`,
            );
            expect(childLanguage(organization, "OrganizationURL")).toBe("bg");
            expect(childText(document.documentElement, "NameIDFormat")).toBe(
                "urn:oasis:names:tc:SAML:2.0:nameid-format:persistent",
            );
            const contacts = Array.from(
                document.getElementsByTagNameNS(
                    metadataNamespace,
                    "ContactPerson",
                ),
            );
            expect(
                contacts.map((contact) => contact.getAttribute("contactType")),
            ).toEqual(["support", "technical"]);
            expect(
                elementChildren(contacts[0]).map(
                    (element) => element.localName,
                ),
            ).toEqual(["Company", "GivenName", "SurName", "EmailAddress"]);
            expect(childText(contacts[0], "Company")).toBe(
                supportContact.company,
            );
            expect(childText(contacts[0], "GivenName")).toBe(
                supportContact.givenName,
            );
            expect(childText(contacts[0], "SurName")).toBe(
                supportContact.surname,
            );
            expect(childText(contacts[0], "EmailAddress")).toBe(
                supportContact.email,
            );
            expect(childText(contacts[1], "EmailAddress")).toBe(
                technicalContact.email,
            );
        });

        it("publishes a configured organization URL instead of the application URL", async () => {
            // Arrange
            const organizationUrl = "https://nkr-test.example.test/";
            stubEnvironment({ organizationUrl });
            // Act
            const { document } = await loadMetadata();
            // Assert
            const organization = child(
                document.documentElement,
                "Organization",
            ) as Element;
            expect(childText(organization, "OrganizationURL")).toBe(
                organizationUrl,
            );
        });

        it("omits contact persons when none are configured", async () => {
            // Arrange
            stubEnvironment({ withContacts: false });
            // Act
            const { document, response } = await loadMetadata();
            // Assert
            expect(response.status).toBe(200);
            expect(
                document.getElementsByTagNameNS(
                    metadataNamespace,
                    "ContactPerson",
                ).length,
            ).toBe(0);
        });

        it("omits the encryption key descriptor when no encryption certificate is configured", async () => {
            // Arrange
            stubEnvironment({ withEncryption: false });

            // Act
            const { document, xml } = await loadMetadata();

            // Assert
            const descriptors = Array.from(
                document.getElementsByTagNameNS(
                    metadataNamespace,
                    "KeyDescriptor",
                ),
            );
            expect(
                descriptors.map((descriptor) => descriptor.getAttribute("use")),
            ).toEqual(["signing"]);
            expect(xml).not.toContain("EncryptionMethod");
            expect(
                verifySignature(xml, document, metadataSigning.pemCertificate),
            ).toBe(true);
        });

        it("publishes unsigned metadata when no signing credential is configured", async () => {
            // Arrange
            stubEnvironment({ withSigning: false, withMetadataSigning: false });

            // Act
            const { document, xml } = await loadMetadata();

            // Assert
            expect(
                document.getElementsByTagNameNS(signatureNamespace, "Signature")
                    .length,
            ).toBe(0);
            expect(xml).not.toContain("PRIVATE KEY");
        });
    });
});

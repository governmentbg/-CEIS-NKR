import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import { validateEauthIdpMetadataSigningCertificates } from "../../eauth-idp-metadata";
import {
    createSelfSignedTestCertificate,
    type TestCertificate,
} from "../test-certificates";
import { createTestIdpMetadata } from "../test-idp-metadata";

const metadataUrl = "https://idp.example.test/saml/metadata/idp";
const idpEntityId = "https://idp.example.test";
let certificate: TestCertificate;
let replacementCertificate: TestCertificate;
let metadataSigner: TestCertificate;
let getMetadata: typeof import("../../eauth-idp-metadata").getEauthIdpMetadata;
const fetchMetadata = vi.fn<typeof fetch>();

beforeAll(() => {
    certificate = createSelfSignedTestCertificate("metadata-idp");
    replacementCertificate = createSelfSignedTestCertificate("rotated-idp");
    metadataSigner = createSelfSignedTestCertificate("metadata-signer");
});
beforeEach(async () => {
    vi.resetModules();
    fetchMetadata.mockReset();
    vi.stubGlobal("fetch", fetchMetadata);
    getMetadata = (await import("../../eauth-idp-metadata"))
        .getEauthIdpMetadata;
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

function serve(xml = createTestIdpMetadata({ certificates: [certificate] })) {
    fetchMetadata.mockResolvedValueOnce(
        new Response(xml, { headers: { "content-type": "application/xml" } }),
    );
}

describe("getEauthIdpMetadata", () => {
    describe("success", () => {
        it("loads the entity id, POST endpoint and signing keys through the trusted URL", async () => {
            // Arrange
            serve();
            // Act
            const result = await getMetadata(metadataUrl, []);
            // Assert
            expect(result).toEqual({
                idpEntityId,
                singleSignOnServiceUrl: `${idpEntityId}/SingleSignOnService`,
                idpSigningCertificates: [certificate.base64Certificate],
            });
            expect(fetchMetadata).toHaveBeenCalledWith(
                metadataUrl,
                expect.objectContaining({
                    headers: { Accept: "application/xml" },
                    redirect: "error",
                    cache: "no-store",
                    signal: expect.any(AbortSignal),
                }),
            );
        });

        it("verifies signed metadata against the pinned certificate and accepts overlapping rotation certificates", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate, replacementCertificate],
                    signer: metadataSigner,
                }),
            );
            // Act
            const result = await getMetadata(metadataUrl, [
                metadataSigner.base64Certificate,
            ]);
            // Assert
            expect(result.idpSigningCertificates).toEqual([
                certificate.base64Certificate,
                replacementCertificate.base64Certificate,
            ]);
        });

        it("accepts a signature by any of the pinned certificates", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    signer: metadataSigner,
                }),
            );
            // Act
            const result = await getMetadata(metadataUrl, [
                replacementCertificate.base64Certificate,
                metadataSigner.base64Certificate,
            ]);
            // Assert
            expect(result.idpEntityId).toBe(idpEntityId);
        });

        it("loads signed metadata without checking the signature when no certificate is pinned", async () => {
            // Arrange
            const rotatedEndpoint = `${idpEntityId}/rotated`;
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    signer: metadataSigner,
                }).replace("/SingleSignOnService", "/rotated"),
            );
            // Act
            const result = await getMetadata(metadataUrl, []);
            // Assert
            expect(result.singleSignOnServiceUrl).toBe(rotatedEndpoint);
        });

        it("reuses fresh metadata and shares concurrent fetches", async () => {
            // Arrange
            serve();
            // Act
            const [first, second] = await Promise.all([
                getMetadata(metadataUrl, []),
                getMetadata(metadataUrl, []),
            ]);
            const third = await getMetadata(metadataUrl, []);
            // Assert
            expect(second).toBe(first);
            expect(third).toBe(first);
            expect(fetchMetadata).toHaveBeenCalledTimes(1);
        });

        it("refreshes expired cache entries and retires removed signing keys", async () => {
            // Arrange
            vi.useFakeTimers({ toFake: ["Date"] });
            const initialTime = Date.now();
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    cacheDuration: "PT1S",
                }),
            );
            await getMetadata(metadataUrl, []);
            vi.setSystemTime(initialTime + 1001);
            serve(
                createTestIdpMetadata({
                    certificates: [replacementCertificate],
                }),
            );
            // Act
            const result = await getMetadata(metadataUrl, []);
            // Assert
            expect(result.idpSigningCertificates).toEqual([
                replacementCertificate.base64Certificate,
            ]);
            expect(fetchMetadata).toHaveBeenCalledTimes(2);
        });

        it("bounds the upstream timestamp-sized cacheDuration to five minutes", async () => {
            // Arrange
            vi.useFakeTimers({ toFake: ["Date"] });
            const initialTime = Date.now();
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    cacheDuration: "P56Y8M28DT18H55M17.240S",
                    validUntil: new Date(initialTime + 3_600_000).toISOString(),
                }),
            );
            await getMetadata(metadataUrl, []);
            vi.setSystemTime(initialTime + 300_001);
            serve();
            // Act
            await getMetadata(metadataUrl, []);
            // Assert
            expect(fetchMetadata).toHaveBeenCalledTimes(2);
        });

        it("refreshes before validUntil even when cacheDuration is longer", async () => {
            // Arrange
            vi.useFakeTimers({ toFake: ["Date"] });
            const initialTime = Date.now();
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    validUntil: new Date(initialTime + 1000).toISOString(),
                }),
            );
            await getMetadata(metadataUrl, []);
            vi.setSystemTime(initialTime + 1001);
            serve();
            // Act
            await getMetadata(metadataUrl, []);
            // Assert
            expect(fetchMetadata).toHaveBeenCalledTimes(2);
        });

        it("uses a key without a use attribute for signing but excludes encryption keys", async () => {
            // Arrange
            const xml = createTestIdpMetadata({
                certificates: [certificate, replacementCertificate],
            })
                .replace('use="signing"', 'use="encryption"')
                .replace(' use="signing"', "");
            serve(xml);
            // Act
            const result = await getMetadata(metadataUrl, []);
            // Assert
            expect(result.idpSigningCertificates).toEqual([
                replacementCertificate.base64Certificate,
            ]);
        });

        it("permits the existing local HTTP container in development", async () => {
            // Arrange
            vi.stubEnv("NODE_ENV", "development");
            const localIdp = "http://localhost:8480";
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    idpEntityId: localIdp,
                }),
            );
            // Act
            const result = await getMetadata(
                `${localIdp}/saml/metadata/idp`,
                [],
            );
            // Assert
            expect(result.idpEntityId).toBe(localIdp);
        });
    });

    describe("failure", () => {
        it.each([
            "http://idp.example.test/metadata",
            "https://user:password@idp.example.test/metadata",
            "https://idp.example.test/metadata#fragment",
            "file:///metadata.xml",
        ])("rejects an unsafe metadata source: %s", async (url) => {
            // Arrange
            serve();
            // Act
            const result = getMetadata(url, []);
            // Assert
            await expect(result).rejects.toThrow("trusted HTTPS metadata URL");
            expect(fetchMetadata).not.toHaveBeenCalled();
        });

        it("rejects HTTP metadata in a deployed production runtime", async () => {
            // Arrange
            vi.stubEnv("NODE_ENV", "production");
            // Act
            const result = getMetadata(
                "http://localhost:8480/saml/metadata/idp",
                [],
            );
            // Assert
            await expect(result).rejects.toThrow("trusted HTTPS metadata URL");
        });

        it.each([
            [
                "a DTD",
                (xml: string) =>
                    `<!DOCTYPE md:EntityDescriptor [<!ENTITY test 'unsafe'>]>${xml}`,
            ],
            [
                "malformed XML",
                (xml: string) => xml.replace("</md:EntityDescriptor>", ""),
            ],
            [
                "the wrong namespace",
                (xml: string) =>
                    xml.replace(
                        "urn:oasis:names:tc:SAML:2.0:metadata",
                        "urn:attacker",
                    ),
            ],
            [
                "an aggregate",
                (xml: string) =>
                    `<md:EntitiesDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata">${xml}</md:EntitiesDescriptor>`,
            ],
            [
                "multiple IdP roles",
                (xml: string) =>
                    xml.replace(
                        "</md:EntityDescriptor>",
                        `${xml.match(/<md:IDPSSODescriptor[\s\S]*<\/md:IDPSSODescriptor>/)?.[0]}</md:EntityDescriptor>`,
                    ),
            ],
            [
                "no POST endpoint",
                (xml: string) =>
                    xml.replace("bindings:HTTP-POST", "bindings:HTTP-Redirect"),
            ],
            [
                "multiple POST endpoints",
                (xml: string) =>
                    xml.replace(
                        "</md:IDPSSODescriptor>",
                        `${xml.match(/<md:SingleSignOnService[^>]*\/>/)?.[0]}</md:IDPSSODescriptor>`,
                    ),
            ],
            [
                "no signing key",
                (xml: string) =>
                    xml.replace('use="signing"', 'use="encryption"'),
            ],
            [
                "an SSO endpoint without a location",
                (xml: string) => xml.replace(/ Location="[^"]*"/, ""),
            ],
            [
                "an HTTP SSO endpoint",
                (xml: string) =>
                    xml.replace(
                        `Location="${idpEntityId}`,
                        'Location="http://idp.example.test',
                    ),
            ],
        ])("rejects metadata containing %s", async (_scenario, change) => {
            // Arrange
            serve(
                change(createTestIdpMetadata({ certificates: [certificate] })),
            );
            // Act
            const result = getMetadata(metadataUrl, []);
            // Assert
            await expect(result).rejects.toThrow();
        });

        it("rejects a changed endpoint in signed metadata", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    signer: certificate,
                }).replace("/SingleSignOnService", "/attacker"),
            );
            // Act
            const result = getMetadata(metadataUrl, [
                certificate.base64Certificate,
            ]);
            // Assert
            await expect(result).rejects.toThrow(
                "Invalid eAuth metadata signature",
            );
        });

        it("rejects a metadata signature made with a key other than the pinned certificate", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    signer: certificate,
                }),
            );
            // Act
            const result = getMetadata(metadataUrl, [
                metadataSigner.base64Certificate,
            ]);
            // Assert
            await expect(result).rejects.toThrow(
                "Invalid eAuth metadata signature",
            );
        });

        it("rejects unsigned metadata when a certificate is pinned", async () => {
            // Arrange
            serve();
            // Act
            const result = getMetadata(metadataUrl, [
                certificate.base64Certificate,
            ]);
            // Assert
            await expect(result).rejects.toThrow(
                "Expected signed eAuth IdP metadata",
            );
        });

        it("rejects metadata carrying a second signature when a certificate is pinned", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    signer: certificate,
                }).replace(
                    /<ds:Signature[\s\S]*?<\/ds:Signature>/,
                    (signature) => `${signature}${signature}`,
                ),
            );
            // Act
            const result = getMetadata(metadataUrl, [
                certificate.base64Certificate,
            ]);
            // Assert
            await expect(result).rejects.toThrow("one metadata signature");
        });

        it("rejects expired metadata", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    validUntil: new Date(Date.now() - 1000).toISOString(),
                }),
            );
            // Act
            const result = getMetadata(metadataUrl, []);
            // Assert
            await expect(result).rejects.toThrow("Expired");
        });

        it("does not use expired keys when refreshing fails and retries on the next call", async () => {
            // Arrange
            vi.useFakeTimers({ toFake: ["Date"] });
            const initialTime = Date.now();
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    cacheDuration: "PT1S",
                }),
            );
            await getMetadata(metadataUrl, []);
            vi.setSystemTime(initialTime + 1001);
            fetchMetadata.mockRejectedValueOnce(new Error("unavailable"));
            // Act
            const result = getMetadata(metadataUrl, []);
            // Assert
            await expect(result).rejects.toThrow("unavailable");
            serve(
                createTestIdpMetadata({
                    certificates: [replacementCertificate],
                }),
            );
            expect(
                (await getMetadata(metadataUrl, [])).idpSigningCertificates,
            ).toEqual([replacementCertificate.base64Certificate]);
        });

        it("rejects a non-XML response", async () => {
            // Arrange
            fetchMetadata.mockResolvedValueOnce(
                new Response("<html/>", {
                    headers: { "content-type": "text/html" },
                }),
            );
            // Act
            const result = getMetadata(metadataUrl, []);
            // Assert
            await expect(result).rejects.toThrow("Expected XML");
        });

        it("limits response size even without Content-Length", async () => {
            // Arrange
            serve(" ".repeat(1024 * 1024 + 1));
            // Act
            const result = getMetadata(metadataUrl, []);
            // Assert
            await expect(result).rejects.toThrow("size limit");
        });

        it("rejects metadata that declares a Content-Length above the size limit", async () => {
            // Arrange
            fetchMetadata.mockResolvedValueOnce(
                new Response("<md:EntityDescriptor/>", {
                    headers: {
                        "content-type": "application/xml",
                        "content-length": String(1024 * 1024 + 1),
                    },
                }),
            );

            // Act
            const result = getMetadata(metadataUrl, []);

            // Assert
            await expect(result).rejects.toThrow("size limit");
        });

        it("rejects a response without a body", async () => {
            // Arrange
            fetchMetadata.mockResolvedValueOnce(
                new Response(null, {
                    headers: { "content-type": "application/xml" },
                }),
            );

            // Act
            const result = getMetadata(metadataUrl, []);

            // Assert
            await expect(result).rejects.toThrow(
                "Empty eAuth metadata response",
            );
        });

        it("rejects a metadata response with a server error status", async () => {
            // Arrange
            fetchMetadata.mockResolvedValueOnce(
                new Response("", {
                    status: 500,
                    headers: { "content-type": "application/xml" },
                }),
            );

            // Act
            const result = getMetadata(metadataUrl, []);

            // Assert
            await expect(result).rejects.toThrow("Unable to retrieve");
        });

        it("rejects metadata whose entity id is not an absolute identifier", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    idpEntityId: "idp-without-scheme",
                }),
            );

            // Act
            const result = getMetadata(metadataUrl, []);

            // Assert
            await expect(result).rejects.toThrow(
                "Expected an absolute IdP entity identifier",
            );
        });

        it("rejects metadata whose signing certificate is not base64", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({ certificates: [certificate] }).replace(
                    certificate.base64Certificate,
                    "not*base64!",
                ),
            );

            // Act
            const result = getMetadata(metadataUrl, []);

            // Assert
            await expect(result).rejects.toThrow(
                "Invalid metadata signing certificate",
            );
        });

        it("rejects a signature that does not cover the EntityDescriptor it sits in", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    signer: certificate,
                }).replace('ID="metadata1"', 'ID="metadata2"'),
            );

            // Act
            const result = getMetadata(metadataUrl, [
                certificate.base64Certificate,
            ]);

            // Assert
            await expect(result).rejects.toThrow(
                "The metadata signature must cover the EntityDescriptor",
            );
        });

        it("rejects metadata with a malformed validUntil", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    validUntil: "2030-01-01",
                }),
            );

            // Act
            const result = getMetadata(metadataUrl, []);

            // Assert
            await expect(result).rejects.toThrow("Invalid metadata validUntil");
        });

        it("rejects metadata with a cacheDuration that has no components", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    cacheDuration: "P",
                }),
            );

            // Act
            const result = getMetadata(metadataUrl, []);

            // Assert
            await expect(result).rejects.toThrow(
                "Invalid metadata cacheDuration",
            );
        });

        it("rejects metadata with a zero cacheDuration", async () => {
            // Arrange
            serve(
                createTestIdpMetadata({
                    certificates: [certificate],
                    cacheDuration: "PT0S",
                }),
            );

            // Act
            const result = getMetadata(metadataUrl, []);

            // Assert
            await expect(result).rejects.toThrow(
                "Invalid metadata cacheDuration",
            );
        });
    });
});

describe("validateEauthIdpMetadataSigningCertificates", () => {
    describe("failure", () => {
        it("rejects a list with no certificate entries", () => {
            // Arrange
            const value = " , ";

            // Act
            const act = () =>
                validateEauthIdpMetadataSigningCertificates(value);

            // Assert
            expect(act).toThrow(
                "Expected a comma-separated list of X.509 certificates",
            );
        });
    });
});

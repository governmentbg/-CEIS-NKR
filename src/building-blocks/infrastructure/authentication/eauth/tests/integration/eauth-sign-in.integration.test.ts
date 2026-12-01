import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
    acceptInvitationAsUser,
    banUser,
    blockOrganization,
    createConcedent,
    createPendingConcedentInvitation,
} from "@/tests/integration/shared-initial-data-factory";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";
import { languageCookieName } from "../../../../../application/localization/language-cookie";
import { authorizationRoleNames } from "../../../../authorization";
import { prisma } from "../../../../database";
import { authenticationService } from "../../../authentication-service";
import { getUniqueIdentificationNumberHash } from "../../../unique-identification-number";
import { eauthProviderId } from "../../eauth-user-repository";
import {
    createSelfSignedTestCertificate,
    type TestCertificate,
} from "../test-certificates";
import { createTestIdpMetadata } from "../test-idp-metadata";
import { createEncodedEauthResponse } from "../test-saml-responses";

const idpEntityId = "http://localhost:18480";
const singleSignOnServiceUrl = `${idpEntityId}/SingleSignOnService`;
const appBaseUrl = process.env.APP_BASE_URL;
const spEntityId = `${appBaseUrl}/api/auth/eauth/metadata`;
const assertionConsumerServiceUrl = `${appBaseUrl}/api/auth/eauth/callback`;
const missingInvitationId = "00000000-0000-7000-8000-000000000000";

let certificate: TestCertificate;
let spSigning: TestCertificate;
let spEncryption: TestCertificate;
let metadataServer: Server;
let initialEnvironmentVariables: Record<string, string | undefined>;

function setEnvironmentVariables(
    environmentVariables: Record<string, string | undefined>,
): void {
    for (const [name, value] of Object.entries(environmentVariables)) {
        if (value === undefined) {
            delete process.env[name];
        } else {
            process.env[name] = value;
        }
    }
}

beforeAll(async () => {
    certificate = createSelfSignedTestCertificate("eauth-integration-idp");
    spSigning = createSelfSignedTestCertificate("eauth-integration-sp-signing");
    spEncryption = createSelfSignedTestCertificate(
        "eauth-integration-sp-encryption",
    );
    metadataServer = createServer((_request, response) => {
        response.writeHead(200, { "content-type": "application/xml" });
        response.end(
            createTestIdpMetadata({
                certificates: [certificate],
                signer: certificate,
                idpEntityId,
                singleSignOnServiceUrl,
            }),
        );
    });
    await new Promise<void>((resolve, reject) => {
        metadataServer.once("error", reject);
        metadataServer.listen(0, "127.0.0.1", resolve);
    });
    const { port } = metadataServer.address() as AddressInfo;

    const environmentVariables = {
        EAUTH_IDP_METADATA_URL: `http://127.0.0.1:${port}/metadata`,
        EAUTH_SP_SIGNING_CERTIFICATE: spSigning.base64Certificate,
        EAUTH_SP_SIGNING_PRIVATE_KEY: spSigning.privateKeyPem,
        EAUTH_SP_ENCRYPTION_CERTIFICATE: spEncryption.base64Certificate,
        EAUTH_SP_ENCRYPTION_PRIVATE_KEY: spEncryption.privateKeyPem,
        EAUTH_LEVEL_OF_ASSURANCE: "LOW",
        EAUTH_PROVIDER_OID: "2.16.100.1.1.1.1.3574",
        EAUTH_SERVICE_OID: "2.16.100.1.1.1.1.3574.1.1.24",
    };

    initialEnvironmentVariables = Object.fromEntries(
        Object.keys(environmentVariables).map((name) => [
            name,
            process.env[name],
        ]),
    );

    setEnvironmentVariables(environmentVariables);
});

afterAll(async () => {
    setEnvironmentVariables(initialEnvironmentVariables);
    metadataServer?.closeAllConnections();
    if (metadataServer?.listening)
        await new Promise<void>((resolve, reject) =>
            metadataServer.close((error) =>
                error ? reject(error) : resolve(),
            ),
        );
});

async function startSignIn(returnUrl: string): Promise<{
    html: string;
    requestId: string;
}> {
    const response = await authenticationService.handleAuthenticationRequest(
        new Request(
            `${appBaseUrl}/api/auth/eauth/sign-in?returnUrl=${encodeURIComponent(returnUrl)}`,
        ),
    );
    const html = await response.text();
    const encodedRequest = /name="SAMLRequest" value="([^"]+)"/.exec(html)?.[1];
    const requestXml = Buffer.from(encodedRequest ?? "", "base64").toString(
        "utf8",
    );

    return {
        html,
        requestId: /\sID="([^"]+)"/.exec(requestXml)?.[1] ?? "",
    };
}

function postAssertion(encodedSamlResponse: string): Promise<Response> {
    return authenticationService.handleAuthenticationRequest(
        new Request(assertionConsumerServiceUrl, {
            body: new URLSearchParams({
                SAMLResponse: encodedSamlResponse,
            }).toString(),
            headers: {
                "content-type": "application/x-www-form-urlencoded",
            },
            method: "POST",
        }),
    );
}

function createAssertion({
    email,
    personIdentifier,
    personName,
    requestId,
}: {
    email?: string | null;
    personIdentifier: string;
    personName?: string;
    requestId: string;
}): string {
    return createEncodedEauthResponse({
        audience: spEntityId,
        destination: assertionConsumerServiceUrl,
        email,
        idpEntityId,
        personIdentifier,
        personName,
        privateKeyPem: certificate.privateKeyPem,
        encryptionCertificatePem: spEncryption.pemCertificate,
        requestId,
    });
}

async function invitePerson(email: string): Promise<{
    invitationId: string;
    organizationId: string;
}> {
    const concedent = await createConcedent({
        organizationName: uniqueName("eAuth Municipality"),
        concedentName: uniqueName("eAuth Roads Concedent"),
    });
    const { invitationId } = await createPendingConcedentInvitation({
        organizationId: concedent.organizationId,
        inviterUserId: concedent.employeeUserId,
        email,
        roles: [authorizationRoleNames.organizationOfficer],
    });

    return { invitationId, organizationId: concedent.organizationId };
}

describe("eAuth sign-in", () => {
    describe("success", () => {
        it("returns a self-posting AuthnRequest addressed to the identity provider", async () => {
            // Arrange
            const returnUrl = "/admin";

            // Act
            const { html, requestId } = await startSignIn(returnUrl);

            // Assert
            expect(html).toContain(`action="${singleSignOnServiceUrl}"`);
            expect(requestId).toMatch(/^ARQ[0-9a-f]{32}$/);
            expect(
                await prisma.verification.count({
                    where: { identifier: `eauth-authn-request:${requestId}` },
                }),
            ).toBe(1);
        });

        it("provisions the person, opens a session and returns to the return url", async () => {
            // Arrange
            const returnUrl = "/admin/concedents";
            const uniqueIdentificationNumber = "7010101010";
            const email = "eauth-provisioned@ncr.local";
            const personName = "Иван Иванов Петров";
            await invitePerson(email);
            const { requestId } = await startSignIn(returnUrl);

            // Act
            const response = await postAssertion(
                createAssertion({
                    email,
                    personIdentifier: `PNOBG-${uniqueIdentificationNumber}`,
                    personName,
                    requestId,
                }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}${returnUrl}`,
            );
            expect(response.headers.get("set-cookie")).toContain(
                "session_token",
            );

            const user = await prisma.user.findUniqueOrThrow({
                where: {
                    uniqueIdentificationNumberHash:
                        getUniqueIdentificationNumberHash(
                            uniqueIdentificationNumber,
                        ),
                },
            });
            expect(response.headers.get("set-cookie")).toContain(
                `${languageCookieName}=${user.culture}`,
            );
            expect(user.email).toBe(email);
            expect(user.firstName).toBe("Иван");
            expect(user.middleName).toBe("Иванов");
            expect(user.lastName).toBe("Петров");
            expect(
                await prisma.session.count({ where: { userId: user.id } }),
            ).toBe(1);
            expect(
                await prisma.account.findFirst({
                    where: { providerId: eauthProviderId, userId: user.id },
                }),
            ).toMatchObject({
                accountId: `PNOBG-${uniqueIdentificationNumber}`,
            });
        });

        it("provisions a person invited at another address when the return url carries the invitation link", async () => {
            // Arrange
            const uniqueIdentificationNumber = "7090909090";
            const invitedEmail = uniqueEmail("eauth-invited-address");
            const eauthEmail = uniqueEmail("eauth-account-address");
            const { invitationId } = await invitePerson(invitedEmail);
            const returnUrl = `/invitation-accept/${invitationId}`;
            const { requestId } = await startSignIn(returnUrl);

            // Act
            const response = await postAssertion(
                createAssertion({
                    email: eauthEmail,
                    personIdentifier: `PNOBG-${uniqueIdentificationNumber}`,
                    requestId,
                }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}${returnUrl}`,
            );
            expect(response.headers.get("set-cookie")).toContain(
                "session_token",
            );
            const user = await prisma.user.findUniqueOrThrow({
                where: {
                    uniqueIdentificationNumberHash:
                        getUniqueIdentificationNumberHash(
                            uniqueIdentificationNumber,
                        ),
                },
            });
            expect(user.email).toBe(eauthEmail);
        });

        it("signs a person in on the membership left by an accepted invitation", async () => {
            // Arrange
            const returnUrl = "/redirect";
            const uniqueIdentificationNumber = "7060606060";
            const personIdentifier = `PNOBG-${uniqueIdentificationNumber}`;
            const email = "eauth-accepted@ncr.local";
            const { invitationId } = await invitePerson(email);
            const invitedSignIn = await startSignIn(returnUrl);
            await postAssertion(
                createAssertion({
                    email,
                    personIdentifier,
                    requestId: invitedSignIn.requestId,
                }),
            );
            const user = await prisma.user.findUniqueOrThrow({
                where: {
                    uniqueIdentificationNumberHash:
                        getUniqueIdentificationNumberHash(
                            uniqueIdentificationNumber,
                        ),
                },
            });
            await acceptInvitationAsUser({ invitationId, userId: user.id });
            const returningSignIn = await startSignIn(returnUrl);

            // Act
            const response = await postAssertion(
                createAssertion({
                    email,
                    personIdentifier,
                    requestId: returningSignIn.requestId,
                }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}${returnUrl}`,
            );
            expect(response.headers.get("set-cookie")).toContain(
                "session_token",
            );
        });

        it("signs an already provisioned person in without creating a second user", async () => {
            // Arrange
            const uniqueIdentificationNumber = "7020202020";
            const personIdentifier = `PNOBG-${uniqueIdentificationNumber}`;
            const uniqueIdentificationNumberHash =
                getUniqueIdentificationNumberHash(uniqueIdentificationNumber);
            await invitePerson("eauth-returning@ncr.local");
            const firstSignIn = await startSignIn("/admin");
            await postAssertion(
                createAssertion({
                    email: "eauth-returning@ncr.local",
                    personIdentifier,
                    requestId: firstSignIn.requestId,
                }),
            );
            const secondSignIn = await startSignIn("/admin");

            // Act
            const response = await postAssertion(
                createAssertion({
                    email: "a-different-address@ncr.local",
                    personIdentifier,
                    requestId: secondSignIn.requestId,
                }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}/admin`,
            );
            expect(
                await prisma.user.count({
                    where: { uniqueIdentificationNumberHash },
                }),
            ).toBe(1);
            const user = await prisma.user.findUniqueOrThrow({
                where: { uniqueIdentificationNumberHash },
            });
            expect(user.email).toBe("eauth-returning@ncr.local");
            expect(
                await prisma.session.count({ where: { userId: user.id } }),
            ).toBe(2);
        });
    });

    describe("failure", () => {
        it("refuses a replayed assertion", async () => {
            // Arrange
            const uniqueIdentificationNumber = "7030303030";
            await invitePerson("eauth-replay@ncr.local");
            const { requestId } = await startSignIn("/admin");
            const encodedResponse = createAssertion({
                email: "eauth-replay@ncr.local",
                personIdentifier: `PNOBG-${uniqueIdentificationNumber}`,
                requestId,
            });
            await postAssertion(encodedResponse);

            // Act
            const response = await postAssertion(encodedResponse);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}/login?eauthError=response_rejected`,
            );
            const user = await prisma.user.findUniqueOrThrow({
                where: {
                    uniqueIdentificationNumberHash:
                        getUniqueIdentificationNumberHash(
                            uniqueIdentificationNumber,
                        ),
                },
            });
            expect(
                await prisma.session.count({ where: { userId: user.id } }),
            ).toBe(1);
        });

        it("refuses a person who is neither an organization member nor invited", async () => {
            // Arrange
            const returnUrl = "/admin";
            const uniqueIdentificationNumber = "7070707070";
            const { requestId } = await startSignIn(returnUrl);

            // Act
            const response = await postAssertion(
                createAssertion({
                    email: "eauth-uninvited@ncr.local",
                    personIdentifier: `PNOBG-${uniqueIdentificationNumber}`,
                    requestId,
                }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}/login?eauthError=organization_access_required&returnUrl=%2Fadmin`,
            );
            expect(response.headers.get("set-cookie")).toBeNull();
            expect(
                await prisma.user.count({
                    where: {
                        uniqueIdentificationNumberHash:
                            getUniqueIdentificationNumberHash(
                                uniqueIdentificationNumber,
                            ),
                    },
                }),
            ).toBe(0);
        });

        it("refuses a person whose return url carries an invitation that cannot be accepted", async () => {
            // Arrange
            const uniqueIdentificationNumber = "7111111111";
            const returnUrl = `/invitation-accept/${missingInvitationId}`;
            const { requestId } = await startSignIn(returnUrl);

            // Act
            const response = await postAssertion(
                createAssertion({
                    email: uniqueEmail("eauth-stale-link"),
                    personIdentifier: `PNOBG-${uniqueIdentificationNumber}`,
                    requestId,
                }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}/login?eauthError=organization_access_required&returnUrl=${encodeURIComponent(returnUrl)}`,
            );
            expect(response.headers.get("set-cookie")).toBeNull();
            expect(
                await prisma.user.count({
                    where: {
                        uniqueIdentificationNumberHash:
                            getUniqueIdentificationNumberHash(
                                uniqueIdentificationNumber,
                            ),
                    },
                }),
            ).toBe(0);
        });

        it("refuses a return url whose invitation segment is not an identifier", async () => {
            // Arrange
            const uniqueIdentificationNumber = "7121212121";
            const returnUrl = "/invitation-accept/not-an-invitation";
            const { requestId } = await startSignIn(returnUrl);

            // Act
            const response = await postAssertion(
                createAssertion({
                    email: uniqueEmail("eauth-malformed-link"),
                    personIdentifier: `PNOBG-${uniqueIdentificationNumber}`,
                    requestId,
                }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}/login?eauthError=organization_access_required&returnUrl=${encodeURIComponent(returnUrl)}`,
            );
            expect(response.headers.get("set-cookie")).toBeNull();
        });

        it("refuses a member whose organization has been blocked", async () => {
            // Arrange
            const uniqueIdentificationNumber = "7080808080";
            const personIdentifier = `PNOBG-${uniqueIdentificationNumber}`;
            const email = "eauth-blocked@ncr.local";
            const { invitationId, organizationId } = await invitePerson(email);
            const invitedSignIn = await startSignIn("/admin");
            await postAssertion(
                createAssertion({
                    email,
                    personIdentifier,
                    requestId: invitedSignIn.requestId,
                }),
            );
            const user = await prisma.user.findUniqueOrThrow({
                where: {
                    uniqueIdentificationNumberHash:
                        getUniqueIdentificationNumberHash(
                            uniqueIdentificationNumber,
                        ),
                },
            });
            await acceptInvitationAsUser({ invitationId, userId: user.id });
            await blockOrganization(organizationId);
            const { requestId } = await startSignIn("/admin");

            // Act
            const response = await postAssertion(
                createAssertion({ email, personIdentifier, requestId }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}/login?eauthError=organization_access_required&returnUrl=%2Fadmin`,
            );
            expect(response.headers.get("set-cookie")).toBeNull();
        });

        it("refuses a member who has been banned", async () => {
            // Arrange
            const uniqueIdentificationNumber = "7131313131";
            const personIdentifier = `PNOBG-${uniqueIdentificationNumber}`;
            const email = uniqueEmail("eauth-banned");
            const { invitationId } = await invitePerson(email);
            const invitedSignIn = await startSignIn("/admin");
            await postAssertion(
                createAssertion({
                    email,
                    personIdentifier,
                    requestId: invitedSignIn.requestId,
                }),
            );
            const user = await prisma.user.findUniqueOrThrow({
                where: {
                    uniqueIdentificationNumberHash:
                        getUniqueIdentificationNumberHash(
                            uniqueIdentificationNumber,
                        ),
                },
            });
            await acceptInvitationAsUser({ invitationId, userId: user.id });
            await banUser(user.id);
            const { requestId } = await startSignIn("/admin");

            // Act
            const response = await postAssertion(
                createAssertion({ email, personIdentifier, requestId }),
            );

            // Assert
            expect(response.status).toBe(403);
            expect(await response.json()).toMatchObject({
                code: "BANNED_USER",
            });
            expect(response.headers.get("set-cookie")).toBeNull();
            expect(
                await prisma.session.count({ where: { userId: user.id } }),
            ).toBe(0);
        });

        it("refuses a first sign-in whose assertion carries no email", async () => {
            // Arrange
            const uniqueIdentificationNumber = "7040404040";
            const returnUrl = "/admin";
            const { requestId } = await startSignIn(returnUrl);

            // Act
            const response = await postAssertion(
                createAssertion({
                    email: null,
                    personIdentifier: `PNOBG-${uniqueIdentificationNumber}`,
                    requestId,
                }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}/login?eauthError=email_missing&returnUrl=%2Fadmin`,
            );
            expect(
                await prisma.user.count({
                    where: {
                        uniqueIdentificationNumberHash:
                            getUniqueIdentificationNumberHash(
                                uniqueIdentificationNumber,
                            ),
                    },
                }),
            ).toBe(0);
        });

        it("refuses an identity that is not confirmed by an identification number", async () => {
            // Arrange
            const { requestId } = await startSignIn("/admin");

            // Act
            const response = await postAssertion(
                createAssertion({
                    email: "eauth-passport@ncr.local",
                    personIdentifier: "PASBG-123456789",
                    requestId,
                }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}/login?eauthError=identifier_not_supported&returnUrl=%2Fadmin`,
            );
        });

        it("refuses an assertion that answers no pending request", async () => {
            // Arrange
            const requestId = "ARQ000000000000000000000000000099";

            // Act
            const response = await postAssertion(
                createAssertion({
                    email: "eauth-unknown-request@ncr.local",
                    personIdentifier: "PNOBG-7050505050",
                    requestId,
                }),
            );

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${appBaseUrl}/login?eauthError=response_rejected`,
            );
        });
    });
});

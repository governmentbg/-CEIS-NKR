import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { languageCookieName } from "../../../../../application/localization/language-cookie";
import {
    EauthResponseError,
    eauthResponseRejectionReasons,
    eauthSignInErrorCodes,
} from "../../../eauth";
import { eauthSamlPlugin } from "../../eauth-saml-plugin";

const mocks = vi.hoisted(() => ({
    createEauthAuthnRequest: vi.fn(),
    extractEauthResponseRequestId: vi.fn(),
    getEauthConfiguration: vi.fn(),
    getRequestIpAddress: vi.fn(),
    getTranslator: vi.fn(),
    loggerWarn: vi.fn(),
    resolveEauthUser: vi.fn(),
    setSessionCookie: vi.fn(),
    validateEauthResponse: vi.fn(),
}));

vi.mock("../../../eauth", async (importOriginal) => ({
    ...(await importOriginal()),
    createEauthAuthnRequest: mocks.createEauthAuthnRequest,
    extractEauthResponseRequestId: mocks.extractEauthResponseRequestId,
    getEauthConfiguration: mocks.getEauthConfiguration,
    resolveEauthUser: mocks.resolveEauthUser,
    validateEauthResponse: mocks.validateEauthResponse,
}));

vi.mock("../../../eauth/eauth-user-repository", () => ({
    eauthUserRepository: {},
}));

vi.mock("@/building-blocks/infrastructure/http", async (importOriginal) => ({
    ...(await importOriginal()),
    getRequestIpAddress: mocks.getRequestIpAddress,
}));

vi.mock("@/building-blocks/infrastructure/logging", async (importOriginal) => ({
    ...(await importOriginal()),
    logger: { warn: mocks.loggerWarn },
}));

vi.mock(
    "@/building-blocks/application/localization/translator",
    async (importOriginal) => ({
        ...(await importOriginal()),
        getTranslator: mocks.getTranslator,
    }),
);

vi.mock("better-auth/cookies", () => ({
    setSessionCookie: mocks.setSessionCookie,
}));

type EndpointCall = (input: unknown) => Promise<unknown>;

const appBaseUrl = "http://localhost:3000";
const singleSignOnServiceUrl = "https://idp.example.test/SingleSignOnService";
const requestId = "ARQ000000000000000000000000000001";
const encodedSamlResponse = "PHNhbWxwOlJlc3BvbnNl";
const returnUrl = "/procedures/list";
const userId = "11111111-1111-7111-8111-111111111111";
const userCulture = "en";
const person = {
    email: "ivan@example.test",
    personIdentifier: "1010101010",
    personName: "Иван Иванов",
    phone: null,
};

const consumeVerificationValueMock = vi.fn();
const createVerificationValueMock = vi.fn();
const findUserByIdMock = vi.fn();
const createSessionMock = vi.fn();

const authContext = {
    internalAdapter: {
        consumeVerificationValue: consumeVerificationValueMock,
        createVerificationValue: createVerificationValueMock,
        createSession: createSessionMock,
        findUserById: findUserByIdMock,
    },
};

const plugin = eauthSamlPlugin();
const signInEndpoint = plugin.endpoints.eauthSignIn as unknown as EndpointCall;
const callbackEndpoint = plugin.endpoints
    .eauthCallback as unknown as EndpointCall;

function issuedRequest(value: unknown) {
    return { value: JSON.stringify(value) };
}

async function captureRedirectHeaders(
    call: Promise<unknown>,
): Promise<Headers> {
    const caught = await call.then(
        () => {
            throw new Error("Expected the callback to redirect.");
        },
        (error: unknown) => error,
    );

    return (caught as { headers: Headers }).headers;
}

async function captureRedirectLocation(
    call: Promise<unknown>,
): Promise<string> {
    return (await captureRedirectHeaders(call)).get("location") ?? "";
}

function callbackInput() {
    return {
        body: { SAMLResponse: encodedSamlResponse },
        context: authContext,
    };
}

beforeEach(() => {
    vi.stubEnv("APP_BASE_URL", appBaseUrl);
    mocks.getTranslator.mockResolvedValue((keyword: string) => keyword);
    mocks.getEauthConfiguration.mockResolvedValue({ singleSignOnServiceUrl });
    mocks.createEauthAuthnRequest.mockReturnValue({
        encodedValue: "encoded-request",
        id: requestId,
    });
    mocks.extractEauthResponseRequestId.mockReturnValue(requestId);
    mocks.getRequestIpAddress.mockResolvedValue("203.0.113.1");
    consumeVerificationValueMock.mockResolvedValue(
        issuedRequest({ returnUrl }),
    );
    mocks.validateEauthResponse.mockResolvedValue(person);
    mocks.resolveEauthUser.mockResolvedValue({
        isSuccess: true,
        user: { culture: userCulture, id: userId },
    });
    findUserByIdMock.mockResolvedValue({ id: userId });
    createSessionMock.mockResolvedValue({ id: "session-id" });
    mocks.setSessionCookie.mockResolvedValue(undefined);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe("eauthSamlPlugin", () => {
    describe("success", () => {
        it("keeps the origin check disabled when it is already disabled for every path", () => {
            // Arrange
            const context = { skipOriginCheck: true };

            // Act
            const result = plugin.init(context as never);

            // Assert
            expect(result).toEqual({});
        });

        it("skips the origin check for the callback path", () => {
            // Arrange
            const context = { skipOriginCheck: undefined };

            // Act
            const result = plugin.init(context as never);

            // Assert
            expect(result).toEqual({
                context: { skipOriginCheck: ["/eauth/callback"] },
            });
        });

        it("keeps the paths already skipped by the origin check", () => {
            // Arrange
            const existingPath = "/webhooks/notify";
            const context = { skipOriginCheck: [existingPath] };

            // Act
            const result = plugin.init(context as never);

            // Assert
            expect(result).toEqual({
                context: {
                    skipOriginCheck: [existingPath, "/eauth/callback"],
                },
            });
        });

        it("returns a self-posting form to the identity provider and stores the return url of the request", async () => {
            // Arrange
            const query = { returnUrl };
            const now = new Date("2026-10-15T09:00:00.000Z");
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(now);

            // Act
            const response = (await signInEndpoint({
                context: authContext,
                query,
            })) as Response;

            // Assert
            expect(response.status).toBe(200);
            expect(response.headers.get("cache-control")).toBe("no-store");
            expect(await response.text()).toContain(singleSignOnServiceUrl);
            expect(createVerificationValueMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    expiresAt: new Date(now.getTime() + 15 * 60 * 1000),
                    identifier: `eauth-authn-request:${requestId}`,
                    value: JSON.stringify({ returnUrl }),
                }),
            );
        });

        it("redirects to the application after a successful sign-in", async () => {
            // Arrange
            const input = callbackInput();

            // Act
            const headers = await captureRedirectHeaders(
                callbackEndpoint(input),
            );

            // Assert
            expect(headers.get("location")).toBe(
                new URL(returnUrl, appBaseUrl).toString(),
            );
            expect(headers.get("set-cookie")).toContain(
                `${languageCookieName}=${userCulture}`,
            );
            expect(consumeVerificationValueMock).toHaveBeenCalledWith(
                `eauth-authn-request:${requestId}`,
            );
            expect(mocks.resolveEauthUser).toHaveBeenCalledWith(
                expect.objectContaining({
                    invitationId: null,
                    ipAddress: "203.0.113.1",
                    person,
                }),
            );
            expect(createSessionMock).toHaveBeenCalledWith(userId);
            expect(mocks.setSessionCookie).toHaveBeenCalledWith(
                expect.objectContaining({ context: authContext }),
                {
                    session: { id: "session-id" },
                    user: { id: userId },
                },
            );
        });

        it("passes the invitation of an invitation return url to the user resolution", async () => {
            // Arrange
            const invitationId = "22222222-2222-7222-8222-222222222222";
            consumeVerificationValueMock.mockResolvedValue(
                issuedRequest({
                    returnUrl: `/invitation-accept/${invitationId}`,
                }),
            );

            // Act
            await captureRedirectLocation(callbackEndpoint(callbackInput()));

            // Assert
            expect(mocks.resolveEauthUser).toHaveBeenCalledWith(
                expect.objectContaining({ invitationId }),
            );
        });

        it("drops a stored return url that cannot be parsed", async () => {
            // Arrange
            consumeVerificationValueMock.mockResolvedValue({
                value: "not json",
            });
            mocks.validateEauthResponse.mockRejectedValue(
                new EauthResponseError(
                    eauthResponseRejectionReasons.invalidAssertion,
                    "The eAuth assertion is invalid.",
                ),
            );

            // Act
            const location = new URL(
                await captureRedirectLocation(
                    callbackEndpoint(callbackInput()),
                ),
            );

            // Assert
            expect(location.searchParams.has("returnUrl")).toBe(false);
        });

        it("redirects to the login page with the response rejected when no request id is in the response", async () => {
            // Arrange
            mocks.extractEauthResponseRequestId.mockReturnValue(null);

            // Act
            const location = new URL(
                await captureRedirectLocation(
                    callbackEndpoint(callbackInput()),
                ),
            );

            // Assert
            expect(location.pathname).toBe("/login");
            expect(location.searchParams.get("eauthError")).toBe(
                eauthSignInErrorCodes.responseRejected,
            );
            expect(location.searchParams.has("returnUrl")).toBe(false);
            expect(consumeVerificationValueMock).not.toHaveBeenCalled();
            expect(mocks.loggerWarn).toHaveBeenCalledWith(
                "Rejected an eAuth response",
                {
                    reason: "no_request_id_in_response",
                    requestId: null,
                },
            );
        });

        it("redirects to the login page with the response rejected when the request was never issued", async () => {
            // Arrange
            consumeVerificationValueMock.mockResolvedValue(null);

            // Act
            const location = new URL(
                await captureRedirectLocation(
                    callbackEndpoint(callbackInput()),
                ),
            );

            // Assert
            expect(location.searchParams.get("eauthError")).toBe(
                eauthSignInErrorCodes.responseRejected,
            );
            expect(mocks.validateEauthResponse).not.toHaveBeenCalled();
            expect(mocks.loggerWarn).toHaveBeenCalledWith(
                "Rejected an eAuth response",
                {
                    reason: "no_pending_request_for_id",
                    requestId,
                },
            );
        });

        it("reports a provider-side cancellation as an authentication cancellation", async () => {
            // Arrange
            mocks.validateEauthResponse.mockRejectedValue(
                new EauthResponseError(
                    eauthResponseRejectionReasons.reportedFailureStatus,
                    "The eAuth response reported a failure.",
                ),
            );

            // Act
            const location = new URL(
                await captureRedirectLocation(
                    callbackEndpoint(callbackInput()),
                ),
            );

            // Assert
            expect(location.searchParams.get("eauthError")).toBe(
                eauthSignInErrorCodes.authenticationCancelled,
            );
            expect(location.searchParams.get("returnUrl")).toBe(returnUrl);
        });

        it("reports a response the application refused as a rejected response", async () => {
            // Arrange
            mocks.validateEauthResponse.mockRejectedValue(
                new EauthResponseError(
                    eauthResponseRejectionReasons.invalidAssertion,
                    "The eAuth assertion is invalid.",
                ),
            );

            // Act
            const location = new URL(
                await captureRedirectLocation(
                    callbackEndpoint(callbackInput()),
                ),
            );

            // Assert
            expect(location.searchParams.get("eauthError")).toBe(
                eauthSignInErrorCodes.responseRejected,
            );
            expect(mocks.loggerWarn).toHaveBeenCalledWith(
                "Rejected an eAuth response",
                {
                    error: "The eAuth assertion is invalid.",
                    reason: eauthResponseRejectionReasons.invalidAssertion,
                    requestId,
                },
            );
        });

        it("reports an unexpected validation failure as an assertion validation failure", async () => {
            // Arrange
            mocks.validateEauthResponse.mockRejectedValue(
                new Error("signature check crashed"),
            );

            // Act
            const location = new URL(
                await captureRedirectLocation(
                    callbackEndpoint(callbackInput()),
                ),
            );

            // Assert
            expect(location.searchParams.get("eauthError")).toBe(
                eauthSignInErrorCodes.responseRejected,
            );
            expect(mocks.loggerWarn).toHaveBeenCalledWith(
                "Rejected an eAuth response",
                {
                    error: "signature check crashed",
                    reason: "assertion_validation_failed",
                    requestId,
                },
            );
        });

        it("logs a non-error validation failure as text", async () => {
            // Arrange
            mocks.validateEauthResponse.mockRejectedValue("unexpected");

            // Act
            await captureRedirectLocation(callbackEndpoint(callbackInput()));

            // Assert
            expect(mocks.loggerWarn).toHaveBeenCalledWith(
                "Rejected an eAuth response",
                {
                    error: "unexpected",
                    reason: "assertion_validation_failed",
                    requestId,
                },
            );
        });

        it("drops a stored return url that is not a string", async () => {
            // Arrange
            consumeVerificationValueMock.mockResolvedValue(
                issuedRequest({ returnUrl: 42 }),
            );
            mocks.validateEauthResponse.mockRejectedValue(
                new EauthResponseError(
                    eauthResponseRejectionReasons.invalidAssertion,
                    "The eAuth assertion is invalid.",
                ),
            );

            // Act
            const location = new URL(
                await captureRedirectLocation(
                    callbackEndpoint(callbackInput()),
                ),
            );

            // Assert
            expect(location.searchParams.has("returnUrl")).toBe(false);
        });

        it("reports a sign-in refused by the user resolution with its error code", async () => {
            // Arrange
            mocks.resolveEauthUser.mockResolvedValue({
                errorCode: eauthSignInErrorCodes.responseRejected,
                isSuccess: false,
            });

            // Act
            const location = new URL(
                await captureRedirectLocation(
                    callbackEndpoint(callbackInput()),
                ),
            );

            // Assert
            expect(location.searchParams.get("eauthError")).toBe(
                eauthSignInErrorCodes.responseRejected,
            );
            expect(createSessionMock).not.toHaveBeenCalled();
        });

        it("reports a response whose resolved user no longer exists as a rejected response", async () => {
            // Arrange
            findUserByIdMock.mockResolvedValue(null);

            // Act
            const location = new URL(
                await captureRedirectLocation(
                    callbackEndpoint(callbackInput()),
                ),
            );

            // Assert
            expect(location.searchParams.get("eauthError")).toBe(
                eauthSignInErrorCodes.responseRejected,
            );
            expect(location.searchParams.get("returnUrl")).toBe(returnUrl);
            expect(createSessionMock).not.toHaveBeenCalled();
        });
    });
});

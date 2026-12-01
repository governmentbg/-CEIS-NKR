import "server-only";

import type { BetterAuthPlugin, GenericEndpointContext } from "better-auth";
import { createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { z } from "zod";

// Imported by file path rather than the localization barrel: the barrel also
// exports the language cookie writer, which pulls the request-mutating cookie
// path into this file's import graph.
import { str } from "../../../application/localization/keywords";
import {
    languageCookieName,
    languageCookieOptions,
} from "../../../application/localization/language-cookie";
import { getTranslator } from "../../../application/localization/translator";
import {
    environmentVariableNames,
    getRequiredEnvironmentValue,
} from "../../environment";
import { getRequestIpAddress } from "../../http";
import { logger } from "../../logging";
import {
    createEauthAuthnRequest,
    createEauthPostBindingForm,
    EauthResponseError,
    type EauthSignInErrorCode,
    eauthResponseRejectionReasons,
    eauthSignInErrorCodes,
    extractEauthResponseRequestId,
    getEauthConfiguration,
    resolveEauthUser,
    validateEauthResponse,
} from "../eauth";
// The write repository stays out of the eauth barrel, so it is composed in here
// by file path rather than re-exported for consumers outside this module.
import { eauthUserRepository } from "../eauth/eauth-user-repository";
import { getInvitationIdFromReturnUrl } from "../invitation-return-url";
import { toSafeReturnUrl } from "../safe-return-url";

const eauthSignInErrorParameterName = "eauthError";
const invitationIdSchema = z.uuid();

const authnRequestIdentifierPrefix = "eauth-authn-request:";
// The stored request only has to outlive the user's trip through the identity
// provider's own login screens.
const authnRequestLifetimeMilliseconds = 15 * 60 * 1000;
const loginPath = "/login";
const callbackEndpointPath = "/eauth/callback";

export function eauthSamlPlugin() {
    return {
        id: "eauth-saml",
        init(context) {
            const existingSkipOriginCheck = context.skipOriginCheck;

            if (existingSkipOriginCheck === true) {
                return {};
            }

            // The identity provider posts the assertion as a cross-site form
            // submission, so this one path cannot be origin checked.
            return {
                context: {
                    skipOriginCheck: [
                        ...(Array.isArray(existingSkipOriginCheck)
                            ? existingSkipOriginCheck
                            : []),
                        callbackEndpointPath,
                    ],
                },
            };
        },
        endpoints: {
            eauthSignIn: createAuthEndpoint(
                "/eauth/sign-in",
                {
                    method: "GET",
                    query: z.object({
                        returnUrl: z.string().optional(),
                    }),
                    metadata: { scope: "server" },
                },
                async (context) => {
                    const configuration = await getEauthConfiguration();
                    const authnRequest = createEauthAuthnRequest({
                        configuration,
                        issueInstant: new Date(),
                    });

                    const [translator] = await Promise.all([
                        getTranslator(),
                        context.context.internalAdapter.createVerificationValue(
                            {
                                expiresAt: new Date(
                                    Date.now() +
                                        authnRequestLifetimeMilliseconds,
                                ),
                                identifier: toAuthnRequestIdentifier(
                                    authnRequest.id,
                                ),
                                value: JSON.stringify({
                                    returnUrl: toSafeReturnUrl(
                                        context.query?.returnUrl,
                                    ),
                                }),
                            },
                        ),
                    ]);

                    return new Response(
                        createEauthPostBindingForm({
                            destination: configuration.singleSignOnServiceUrl,
                            encodedRequest: authnRequest.encodedValue,
                            submitLabel: translator(
                                str.core.auth.eauthContinueToProvider,
                            ),
                            title: translator(
                                str.core.auth.eauthRedirectingTitle,
                            ),
                        }),
                        {
                            headers: {
                                "cache-control": "no-store",
                                "content-type": "text/html; charset=utf-8",
                            },
                        },
                    );
                },
            ),
            eauthCallback: createAuthEndpoint(
                callbackEndpointPath,
                {
                    method: "POST",
                    body: z.object({
                        SAMLResponse: z.string(),
                    }),
                    metadata: {
                        allowedMediaTypes: [
                            "application/x-www-form-urlencoded",
                        ],
                        scope: "server",
                    },
                },
                async (context) => {
                    throw context.redirect(
                        await completeEauthSignIn(context, {
                            encodedSamlResponse: context.body.SAMLResponse,
                        }),
                    );
                },
            ),
        },
    } satisfies BetterAuthPlugin;
}

async function completeEauthSignIn(
    context: GenericEndpointContext,
    { encodedSamlResponse }: { readonly encodedSamlResponse: string },
): Promise<string> {
    const requestId = extractEauthResponseRequestId(encodedSamlResponse);
    const issuedRequest = requestId
        ? await context.context.internalAdapter.consumeVerificationValue(
              toAuthnRequestIdentifier(requestId),
          )
        : null;

    if (!requestId || !issuedRequest) {
        logger.warn("Rejected an eAuth response", {
            reason: requestId
                ? "no_pending_request_for_id"
                : "no_request_id_in_response",
            requestId,
        });

        return buildSignInErrorUrl({
            errorCode: eauthSignInErrorCodes.responseRejected,
            returnUrl: null,
        });
    }

    const returnUrl = readIssuedRequestReturnUrl(issuedRequest.value);

    let person: Awaited<ReturnType<typeof validateEauthResponse>>;

    try {
        person = await validateEauthResponse({
            configuration: await getEauthConfiguration(),
            encodedSamlResponse,
            requestId,
        });
    } catch (error) {
        const reason =
            error instanceof EauthResponseError
                ? error.reason
                : "assertion_validation_failed";

        logger.warn("Rejected an eAuth response", {
            error: error instanceof Error ? error.message : String(error),
            reason,
            requestId,
        });

        return buildSignInErrorUrl({
            // A provider-reported failure is the user cancelling or timing out
            // at eAuth, which is worth telling them apart from a response this
            // application refused to trust.
            errorCode:
                reason === eauthResponseRejectionReasons.reportedFailureStatus
                    ? eauthSignInErrorCodes.authenticationCancelled
                    : eauthSignInErrorCodes.responseRejected,
            returnUrl,
        });
    }

    const resolution = await resolveEauthUser({
        invitationId: readIssuedRequestInvitationId(returnUrl),
        ipAddress: await getRequestIpAddress(),
        person,
        store: eauthUserRepository,
    });

    if (!resolution.isSuccess) {
        logger.warn("Refused an eAuth sign-in", {
            errorCode: resolution.errorCode,
        });

        return buildSignInErrorUrl({
            errorCode: resolution.errorCode,
            returnUrl,
        });
    }

    const user = await context.context.internalAdapter.findUserById(
        resolution.user.id,
    );

    if (!user) {
        return buildSignInErrorUrl({
            errorCode: eauthSignInErrorCodes.responseRejected,
            returnUrl,
        });
    }

    const session = await context.context.internalAdapter.createSession(
        user.id,
    );

    await setSessionCookie(context, { session, user });
    context.setCookie(
        languageCookieName,
        resolution.user.culture,
        languageCookieOptions,
    );

    return toApplicationUrl(returnUrl);
}

function toAuthnRequestIdentifier(requestId: string): string {
    return `${authnRequestIdentifierPrefix}${requestId}`;
}

function readIssuedRequestReturnUrl(value: string): string {
    try {
        const parsedValue: unknown = JSON.parse(value);

        return toSafeReturnUrl(
            parsedValue &&
                typeof parsedValue === "object" &&
                "returnUrl" in parsedValue &&
                typeof parsedValue.returnUrl === "string"
                ? parsedValue.returnUrl
                : null,
        );
    } catch {
        return toSafeReturnUrl(null);
    }
}

function readIssuedRequestInvitationId(returnUrl: string): string | null {
    const invitationId = getInvitationIdFromReturnUrl(returnUrl);

    return invitationId && invitationIdSchema.safeParse(invitationId).success
        ? invitationId
        : null;
}

function buildSignInErrorUrl({
    errorCode,
    returnUrl,
}: {
    readonly errorCode: EauthSignInErrorCode;
    readonly returnUrl: string | null;
}): string {
    const loginUrl = new URL(loginPath, getApplicationBaseUrl());

    loginUrl.searchParams.set(eauthSignInErrorParameterName, errorCode);

    if (returnUrl && returnUrl !== "/") {
        loginUrl.searchParams.set("returnUrl", returnUrl);
    }

    return loginUrl.toString();
}

function toApplicationUrl(path: string): string {
    return new URL(path, getApplicationBaseUrl()).toString();
}

function getApplicationBaseUrl(): string {
    return getRequiredEnvironmentValue(environmentVariableNames.appBaseUrl);
}

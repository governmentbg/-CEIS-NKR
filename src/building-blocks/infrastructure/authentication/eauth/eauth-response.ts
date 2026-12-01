import "server-only";

import {
    type Profile,
    SAML,
    SamlStatusError,
    ValidateInResponseTo,
} from "@node-saml/node-saml";

import { eauthAttributeNames } from "./eauth-attributes";
import type { EauthConfiguration } from "./eauth-configuration";
import { toPemCertificate } from "./eauth-sp-configuration";

// eAuth keeps the assertion Conditions window at three minutes either side of
// now; capping the assertion age as well bounds replay to the same window even
// if an issuer widens Conditions.
const assertionMaxAgeMilliseconds = 5 * 60 * 1000;
const acceptedClockSkewMilliseconds = 5 * 1000;
const statusCodePattern = /<(?:[\w.-]+:)?StatusCode\b[^>]*\sValue="([^"]+)"/;
const successStatusCode = "urn:oasis:names:tc:SAML:2.0:status:Success";
const responseInResponseToPattern =
    /<(?:[\w.-]+:)?Response\b[^>]*\sInResponseTo="([^"]+)"/;

export type EauthAuthenticatedPerson = {
    readonly email: string | null;
    readonly personIdentifier: string;
    readonly personName: string;
    readonly phone: string | null;
};

// A rejected sign-in tells the user only that it failed, so the reason has to
// be carried separately for the log: these are the cases an operator has to be
// able to tell apart when a person reports they cannot sign in.
export const eauthResponseRejectionReasons = {
    assertionForAnotherService: "assertion_for_another_service",
    invalidAssertion: "invalid_assertion",
    missingPersonIdentifier: "missing_person_identifier",
    reportedFailureStatus: "reported_failure_status",
    unexpectedIssuer: "unexpected_issuer",
} as const;

export type EauthResponseRejectionReason =
    (typeof eauthResponseRejectionReasons)[keyof typeof eauthResponseRejectionReasons];

export class EauthResponseError extends Error {
    constructor(
        readonly reason: EauthResponseRejectionReason,
        message: string,
    ) {
        super(message);
        this.name = "EauthResponseError";
    }
}

// Read only as a lookup key for the request this response claims to answer:
// the request id is then consumed from storage and handed back to node-saml,
// which re-checks it against the signed assertion.
export function extractEauthResponseRequestId(
    encodedSamlResponse: string,
): string | null {
    let decodedResponse: string;

    try {
        decodedResponse = Buffer.from(encodedSamlResponse, "base64").toString(
            "utf8",
        );
    } catch {
        return null;
    }

    return responseInResponseToPattern.exec(decodedResponse)?.[1] ?? null;
}

export async function validateEauthResponse({
    configuration,
    encodedSamlResponse,
    requestId,
}: {
    readonly configuration: EauthConfiguration;
    readonly encodedSamlResponse: string;
    readonly requestId: string;
}): Promise<EauthAuthenticatedPerson> {
    const serviceProvider = new SAML({
        acceptedClockSkewMs: acceptedClockSkewMilliseconds,
        audience: configuration.spEntityId,
        cacheProvider: createIssuedRequestCacheProvider(requestId),
        callbackUrl: configuration.assertionConsumerServiceUrl,
        decryptionPvk: configuration.encryption?.privateKey,
        entryPoint: configuration.singleSignOnServiceUrl,
        idpCert: configuration.idpSigningCertificates.map((certificate) =>
            toPemCertificate(certificate),
        ),
        idpIssuer: configuration.idpEntityId,
        issuer: configuration.spEntityId,
        maxAssertionAgeMs: assertionMaxAgeMilliseconds,
        validateInResponseTo: ValidateInResponseTo.always,
        wantAssertionsSigned: true,
        // eAuth signs the assertion, never the enclosing response.
        wantAuthnResponseSigned: false,
    });

    const profile = await readValidatedProfile(
        serviceProvider,
        encodedSamlResponse,
    );

    if (!profile) {
        throw new EauthResponseError(
            eauthResponseRejectionReasons.invalidAssertion,
            "The eAuth response carried no authenticated profile.",
        );
    }

    assertSuccessStatus(profile);
    assertAssertionIssuer(profile, configuration);
    assertAssertionRecipient(profile, configuration);

    const personIdentifier = readSingleAttribute(
        profile,
        eauthAttributeNames.personIdentifier,
    );

    if (!personIdentifier) {
        throw new EauthResponseError(
            eauthResponseRejectionReasons.missingPersonIdentifier,
            "The eAuth assertion carried no person identifier.",
        );
    }

    const personName = readSingleAttribute(
        profile,
        eauthAttributeNames.personName,
    );

    if (!personName) {
        throw new EauthResponseError(
            eauthResponseRejectionReasons.invalidAssertion,
            "The eAuth assertion carried no person name.",
        );
    }

    return {
        email: readSingleAttribute(profile, eauthAttributeNames.email),
        personIdentifier,
        personName,
        phone: readSingleAttribute(profile, eauthAttributeNames.phone),
    };
}

// eAuth answers a cancelled or timed-out authentication with a status-only
// response, and node-saml raises SamlStatusError for it before it ever returns a
// profile — so the reason has to be recovered here rather than from the status of
// a response that did carry an assertion.
async function readValidatedProfile(
    serviceProvider: SAML,
    encodedSamlResponse: string,
): Promise<Profile | null> {
    try {
        const { profile } = await serviceProvider.validatePostResponseAsync({
            SAMLResponse: encodedSamlResponse,
        });

        return profile;
    } catch (error) {
        if (error instanceof SamlStatusError) {
            throw new EauthResponseError(
                eauthResponseRejectionReasons.reportedFailureStatus,
                error.message,
            );
        }

        throw error;
    }
}

// A cancelled or timed-out authentication comes back as a SAML response too,
// so the status decides whether there is an authentication to trust at all.
function assertSuccessStatus(profile: Profile): void {
    const statusCode = statusCodePattern.exec(
        profile.getSamlResponseXml?.() ?? "",
    )?.[1];

    if (statusCode !== successStatusCode) {
        throw new EauthResponseError(
            eauthResponseRejectionReasons.reportedFailureStatus,
            `The eAuth response reported status "${statusCode ?? "unknown"}".`,
        );
    }
}

// The signature already binds the assertion to the pinned certificate; the
// issuer check keeps a certificate that is ever shared between eAuth
// environments from crossing them.
function assertAssertionIssuer(
    profile: Profile,
    configuration: EauthConfiguration,
): void {
    if (profile.issuer !== configuration.idpEntityId) {
        throw new EauthResponseError(
            eauthResponseRejectionReasons.unexpectedIssuer,
            "The eAuth assertion was issued by an unexpected identity provider.",
        );
    }
}

// node-saml validates the signature, audience, conditions and InResponseTo, but
// not the recipient the assertion was minted for, which is what stops a valid
// assertion issued for another service provider endpoint being replayed here.
function assertAssertionRecipient(
    profile: Profile,
    configuration: EauthConfiguration,
): void {
    const recipient = readAssertionRecipient(profile);

    if (recipient !== configuration.assertionConsumerServiceUrl) {
        throw new EauthResponseError(
            eauthResponseRejectionReasons.assertionForAnotherService,
            "The eAuth assertion was issued for a different assertion consumer service.",
        );
    }
}

function readAssertionRecipient(profile: Profile): string | null {
    const assertion = profile.getAssertion?.() as
        | {
              Assertion?: {
                  Subject?: {
                      SubjectConfirmation?: {
                          SubjectConfirmationData?: {
                              $?: { Recipient?: string };
                          }[];
                      }[];
                  }[];
              };
          }
        | undefined;

    const recipient =
        assertion?.Assertion?.Subject?.[0]?.SubjectConfirmation?.[0]
            ?.SubjectConfirmationData?.[0]?.$?.Recipient;

    return typeof recipient === "string" ? recipient : null;
}

function readSingleAttribute(
    profile: Profile,
    attributeName: string,
): string | null {
    const value = profile[attributeName];

    if (typeof value === "string") {
        return value.trim() || null;
    }

    if (Array.isArray(value)) {
        const [firstValue] = value;

        return typeof firstValue === "string"
            ? firstValue.trim() || null
            : null;
    }

    return null;
}

// The only request id this validation may accept is the one just consumed from
// storage, so the cache is scoped to that single value instead of being a
// mutable store node-saml could accumulate ids in.
function createIssuedRequestCacheProvider(requestId: string) {
    return {
        async getAsync(key: string): Promise<string | null> {
            return key === requestId ? new Date().toISOString() : null;
        },
        async removeAsync(key: string | null): Promise<string | null> {
            return key === requestId ? key : null;
        },
        async saveAsync(): Promise<null> {
            return null;
        },
    };
}

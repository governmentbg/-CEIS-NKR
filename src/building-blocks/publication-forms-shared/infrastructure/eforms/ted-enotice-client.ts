import "server-only";

import {
    environmentVariableNames,
    getPositiveIntegerEnvironmentValue,
    getRequiredEnvironmentValue,
} from "../../../infrastructure/environment";
import { logger } from "../../../infrastructure/logging";

// The eForms Central Validation Service runs the notice against one of two rule
// sets. `STATIC` runs only rules decidable from the notice's own content;
// `DYNAMIC` adds rules that depend on information outside it (e.g. the current
// date, or another notice) — the full check TED applies at submission, which is
// what an author wants to preview. The TED API enum is upper-case. (The SDK
// version is chosen separately, via the notice's CustomizationID.)
export type NoticeValidationMode = "DYNAMIC" | "STATIC";

export interface NoticeValidationInput {
    readonly noticeXml: string;
    // ISO 639-1 language for the human-readable messages in the report.
    readonly language: string;
    readonly validationMode: NoticeValidationMode;
}

export interface NoticeSubmissionInput {
    readonly noticeXml: string;
    // The Publications Office notifies this address about the publication
    // lifecycle: the user who submitted the notice.
    readonly noticeAuthorEmail: string;
}

export interface NoticeStatusInput {
    // The notice identifier (BT-701, without the version) the notice was
    // submitted under — the businessId every TED lifecycle query keys on.
    readonly noticeId: string;
}

export interface NoticeRenderInput {
    readonly noticeXml: string;
    // ISO 639-1 language the rendering's field labels are shown in. The notice's
    // own content follows it where the notice carries that language, and falls
    // back to the notice's first official language otherwise.
    readonly language: string;
}

export interface TedApiResponse {
    readonly status: number;
    readonly contentType: string | null;
    // The raw response body. For validation, HTTP 200 carries the SVRL report and
    // HTTP 400 carries a JSON error body (XSD/lexical failure); both are outcomes
    // the caller interprets. Non-outcome statuses are thrown as errors instead.
    readonly body: string;
}

// A response whose body is the artifact itself rather than text to interpret
// (the rendered document), so the bytes are carried back untouched.
export interface TedBinaryApiResponse {
    readonly status: number;
    readonly contentType: string | null;
    readonly content: Buffer;
}

// A thin client over the harmonised TED API
// (`api.ted.europa.eu/{version}/{resource}/{action}`) authenticated with a bearer
// token. It owns the base URL, auth, and transport so notice operations
// (validation now; submission/publication later) share one configuration.
export interface TedENoticeClient {
    validate(input: NoticeValidationInput): Promise<TedApiResponse>;
    submit(input: NoticeSubmissionInput): Promise<TedApiResponse>;
    getNoticeStatus(input: NoticeStatusInput): Promise<TedApiResponse>;
    renderNotice(input: NoticeRenderInput): Promise<TedBinaryApiResponse>;
}

interface TedApiClientConfiguration {
    readonly baseUrl: string;
    readonly apiKey: string;
    readonly requestTimeoutMilliseconds: number;
}

// TED answered with a status outside the caller's outcome set: the request
// round-tripped, so the notice was definitively not accepted.
class TedApiResponseError extends Error {
    public readonly status: number;
    public readonly body: string;

    public constructor(message: string, status: number, body: string) {
        super(message);
        this.status = status;
        this.body = body;
    }
}

// A submit request failed without a definitive TED response (e.g. a timeout or
// a connection drop after the request was sent). Submission is not idempotent:
// TED may have received and accepted the notice, so the caller must not treat
// the attempt as safely retryable — resubmitting could publish a duplicate.
export class TedSubmissionOutcomeUnknownError extends Error {
    public constructor(cause: unknown) {
        super(
            "The TED submit request failed without a definitive response; the notice may still have been received.",
            { cause },
        );
    }
}

// Failure codes raised before the request body could have been transmitted
// (DNS resolution, TCP connect, route errors). Only these submit failures are
// provably "never sent" and safe to surface as retryable; anything else may
// have reached TED after the response was lost.
const notTransmittedFailureCodes = new Set([
    "ENOTFOUND",
    "EAI_AGAIN",
    "ECONNREFUSED",
    "EHOSTUNREACH",
    "ENETUNREACH",
    "UND_ERR_CONNECT_TIMEOUT",
]);

function failedBeforeTransmission(error: unknown): boolean {
    return collectFailureCodes(error).some((code) =>
        notTransmittedFailureCodes.has(code),
    );
}

function collectFailureCodes(error: unknown): string[] {
    if (!(error instanceof Error)) {
        return [];
    }

    const codes: string[] = [];
    const code = (error as { code?: unknown }).code;

    if (typeof code === "string") {
        codes.push(code);
    }

    if (error instanceof AggregateError) {
        for (const inner of error.errors) {
            codes.push(...collectFailureCodes(inner));
        }
    }

    codes.push(...collectFailureCodes(error.cause));

    return codes;
}

const validatePath = "/v3/notices/validate";

// Validation reports a result on HTTP 200 (SVRL) and 400 (XSD/lexical failure,
// JSON body). Auth, rate-limit and server statuses are not validation outcomes,
// so they are thrown and reported as a service failure the caller can retry.
const validationOutcomeStatuses = [200, 400];

const submitPath = "/v3/notices/submit";

// Submission answers HTTP 201 whether or not TED's own CVS run passed — the
// JSON body's `success` flag carries that outcome. Every other status (missing
// metadata, unparsable notice, duplicate business id, auth, CVS outage) is an
// error, not an outcome, and is thrown.
const submissionOutcomeStatuses = [201];

// "Search your submitted notices": filtered by the notice identifier it
// returns the notice's lifecycle status and, once published, the TED
// publication number. Answers HTTP 200 even for zero matches.
const noticeStatusPath = "/v3/notices";

const noticeStatusOutcomeStatuses = [200];

const renderPath = "/v3/notices/render";

// TED renders either PDF or HTML; this registry asks for the printable document.
const renderFormat = "PDF";

// Only HTTP 200 carries a rendering. TED answers 202 when it could not finish
// before the connection timed out, with a placeholder document that says so —
// handing that to an author as their notice would be worse than failing, so it
// is thrown like any other non-outcome status.
const renderOutcomeStatuses = [200];

// Temporary workaround (November 2026): the TED Viewer behind the render
// endpoint answers "Sdk version 1.14 does not exist" although TED still lists
// 1.14 as active and validates it, and it renders only SDK 1.16 notices. A
// rejected notice is rendered again under the 1.16 CustomizationID, which
// affects only this preview rendering; validation and submission keep the
// notice's own SDK version. Remove once TED renders the active versions again.
const renderFallbackCustomizationId = "eforms-sdk-1.16";

const unknownSdkVersionPattern = /Sdk version \S+ does not exist/;

const customizationIdPattern =
    /(<cbc:CustomizationID[^>]*>)[^<]*(<\/cbc:CustomizationID>)/;

// The Publications Office sends its notice author notifications in this EU
// official language (ISO 639-1). The registry's authors are Bulgarian
// contracting authorities.
const noticeAuthorLanguage = "bg";

// Abort a request that has not completed in this window so a stalled TED
// endpoint cannot hang the request path indefinitely. Overridable via
// TED_REQUEST_TIMEOUT_MILLISECONDS; this is the fallback when it is unset.
const defaultRequestTimeoutMilliseconds = 30_000;

const globalForTedENoticeClient = globalThis as unknown as {
    tedENoticeClient?: TedENoticeClient;
};

export function getTedENoticeClient(): TedENoticeClient {
    globalForTedENoticeClient.tedENoticeClient ??= createTedENoticeClient(
        createTedApiClientConfigurationFromEnvironment(),
    );

    return globalForTedENoticeClient.tedENoticeClient;
}

function createTedENoticeClient(
    configuration: TedApiClientConfiguration,
): TedENoticeClient {
    const baseUrl = trimTrailingSlash(configuration.baseUrl);

    // The body is read inside the timeout window, so a response that stalls
    // mid-stream is aborted too and not only one that never starts.
    async function withRequestTimeout<T>(
        path: string,
        run: (signal: AbortSignal) => Promise<T>,
    ): Promise<T> {
        const abortController = new AbortController();
        const timeout = setTimeout(() => {
            abortController.abort(
                new Error(
                    `TED API request to ${path} timed out after ${configuration.requestTimeoutMilliseconds}ms.`,
                ),
            );
        }, configuration.requestTimeoutMilliseconds);

        try {
            return await run(abortController.signal);
        } finally {
            clearTimeout(timeout);
        }
    }

    function send(
        method: "GET" | "POST",
        path: string,
        body: BodyInit | undefined,
        headers: Record<string, string>,
        signal: AbortSignal,
    ): Promise<Response> {
        return fetch(`${baseUrl}${path}`, {
            method,
            headers: {
                ...headers,
                Authorization: `Bearer ${configuration.apiKey}`,
            },
            body,
            signal,
        });
    }

    function request(
        method: "GET" | "POST",
        path: string,
        body: BodyInit | undefined,
        headers: Record<string, string>,
        allowedStatuses: readonly number[],
    ): Promise<TedApiResponse> {
        return withRequestTimeout(path, async (signal) => {
            const response = await send(method, path, body, headers, signal);
            const responseBody = await response.text();

            if (!allowedStatuses.includes(response.status)) {
                throw unexpectedStatus(path, response.status, responseBody);
            }

            return {
                status: response.status,
                contentType: response.headers.get("content-type"),
                body: responseBody,
            };
        });
    }

    function requestBinary(
        path: string,
        body: BodyInit,
        headers: Record<string, string>,
        allowedStatuses: readonly number[],
    ): Promise<TedBinaryApiResponse> {
        return withRequestTimeout(path, async (signal) => {
            const response = await send("POST", path, body, headers, signal);

            // A status outside the outcome set carries a JSON error body rather
            // than the artifact, so it is read as text to keep TED's own
            // message in the thrown error.
            if (!allowedStatuses.includes(response.status)) {
                throw unexpectedStatus(
                    path,
                    response.status,
                    await response.text(),
                );
            }

            return {
                status: response.status,
                contentType: response.headers.get("content-type"),
                content: Buffer.from(await response.arrayBuffer()),
            };
        });
    }

    // The render endpoint names the base64 notice `file`, where validation
    // names the same payload `notice`.
    function requestRender(
        noticeXml: string,
        language: string,
    ): Promise<TedBinaryApiResponse> {
        return requestBinary(
            renderPath,
            JSON.stringify({
                file: Buffer.from(noticeXml, "utf8").toString("base64"),
                language,
                format: renderFormat,
            }),
            {
                "Content-Type": "application/json",
                Accept: "application/pdf",
            },
            renderOutcomeStatuses,
        );
    }

    function post(
        path: string,
        body: BodyInit,
        headers: Record<string, string>,
        allowedStatuses: readonly number[],
    ): Promise<TedApiResponse> {
        return request("POST", path, body, headers, allowedStatuses);
    }

    return {
        validate(input: NoticeValidationInput): Promise<TedApiResponse> {
            return post(
                validatePath,
                JSON.stringify({
                    notice: Buffer.from(input.noticeXml, "utf8").toString(
                        "base64",
                    ),
                    language: input.language,
                    validationMode: input.validationMode,
                }),
                {
                    "Content-Type": "application/json",
                    Accept: "application/xml",
                },
                validationOutcomeStatuses,
            );
        },

        async submit(input: NoticeSubmissionInput): Promise<TedApiResponse> {
            // Multipart per the TED submit contract: the notice XML as a binary
            // part and the author metadata as a JSON part. fetch derives the
            // multipart boundary itself, so no Content-Type header is set here.
            const formData = new FormData();
            formData.append(
                "metadata",
                new Blob(
                    [
                        JSON.stringify({
                            noticeAuthorEmail: input.noticeAuthorEmail,
                            noticeAuthorLang: noticeAuthorLanguage,
                        }),
                    ],
                    { type: "application/json" },
                ),
            );
            formData.append(
                "notice",
                new Blob([input.noticeXml], { type: "application/xml" }),
                "notice.xml",
            );

            try {
                return await post(
                    submitPath,
                    formData,
                    { Accept: "application/json" },
                    submissionOutcomeStatuses,
                );
            } catch (error) {
                if (
                    error instanceof TedApiResponseError ||
                    failedBeforeTransmission(error)
                ) {
                    throw error;
                }

                throw new TedSubmissionOutcomeUnknownError(error);
            }
        },

        async renderNotice(
            input: NoticeRenderInput,
        ): Promise<TedBinaryApiResponse> {
            try {
                return await requestRender(input.noticeXml, input.language);
            } catch (error) {
                if (!isUnknownSdkVersionResponse(error)) {
                    throw error;
                }

                logger.warn(
                    "TED rejected the notice's SDK version for rendering; rendering it under the fallback SDK version.",
                    { fallbackCustomizationId: renderFallbackCustomizationId },
                );

                return requestRender(
                    input.noticeXml.replace(
                        customizationIdPattern,
                        `$1${renderFallbackCustomizationId}$2`,
                    ),
                    input.language,
                );
            }
        },

        getNoticeStatus(input: NoticeStatusInput): Promise<TedApiResponse> {
            // The search endpoint binds NoticeSearchRequest properties as
            // individual query parameters; filtering on `id` narrows the
            // result to the versions of one submitted notice.
            const query = new URLSearchParams({ id: input.noticeId });

            return request(
                "GET",
                `${noticeStatusPath}?${query.toString()}`,
                undefined,
                { Accept: "application/json" },
                noticeStatusOutcomeStatuses,
            );
        },
    };
}

function createTedApiClientConfigurationFromEnvironment(): TedApiClientConfiguration {
    return {
        baseUrl: getRequiredEnvironmentValue(
            environmentVariableNames.tedApiBaseUrl,
        ),
        apiKey: getRequiredEnvironmentValue(environmentVariableNames.tedApiKey),
        requestTimeoutMilliseconds:
            getPositiveIntegerEnvironmentValue(
                environmentVariableNames.tedRequestTimeoutMilliseconds,
            ) ?? defaultRequestTimeoutMilliseconds,
    };
}

function trimTrailingSlash(value: string): string {
    let end = value.length;
    while (end > 0 && value[end - 1] === "/") {
        end--;
    }
    return value.slice(0, end);
}

function unexpectedStatus(
    path: string,
    status: number,
    body: string,
): TedApiResponseError {
    return new TedApiResponseError(
        `TED API request to ${path} failed with status ${status}: ${truncate(body)}`,
        status,
        body,
    );
}

function isUnknownSdkVersionResponse(error: unknown): boolean {
    return (
        error instanceof TedApiResponseError &&
        error.status === 400 &&
        unknownSdkVersionPattern.test(error.body)
    );
}

function truncate(value: string, maxLength = 500): string {
    return value.length > maxLength ? `${value.slice(0, maxLength)}…` : value;
}

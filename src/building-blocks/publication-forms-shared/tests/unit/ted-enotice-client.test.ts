import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    getTedENoticeClient,
    TedSubmissionOutcomeUnknownError,
} from "../../infrastructure/eforms/ted-enotice-client";

const baseUrl = "https://ted.example.test/api/";
const apiKey = "test-ted-key";
const noticeXml = "<ContractNotice/>";
const noticeId = "00123456-2026";
const validationInput = {
    noticeXml,
    language: "bg",
    validationMode: "STATIC" as const,
};
const submissionInput = {
    noticeXml,
    noticeAuthorEmail: "author@example.test",
};

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status: number): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
    });
}

function requestedUrl(callIndex = 0): string {
    return String(fetchMock.mock.calls[callIndex][0]);
}

function requestInit(callIndex = 0): RequestInit {
    return fetchMock.mock.calls[callIndex][1] as RequestInit;
}

function networkError(code: string): Error {
    return Object.assign(new Error("connection failed"), { code });
}

function rejectingFetchWith(error: unknown): void {
    fetchMock.mockRejectedValue(error);
}

async function captureError(work: Promise<unknown>): Promise<unknown> {
    return work.then(
        () => null,
        (error: unknown) => error,
    );
}

beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("TED_API_BASE_URL", baseUrl);
    vi.stubEnv("TED_API_KEY", apiKey);
    vi.stubEnv("TED_REQUEST_TIMEOUT_MILLISECONDS", "");
    delete (globalThis as { tedENoticeClient?: unknown }).tedENoticeClient;
    fetchMock.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    delete (globalThis as { tedENoticeClient?: unknown }).tedENoticeClient;
});

describe("getTedENoticeClient", () => {
    describe("success", () => {
        it("returns the same client on every call", () => {
            // Act
            const first = getTedENoticeClient();
            const second = getTedENoticeClient();

            // Assert
            expect(second).toBe(first);
        });

        it("validates a notice by posting its base64 content with the bearer key", async () => {
            // Arrange
            fetchMock.mockResolvedValue(
                new Response("<svrl:schematron-output/>", {
                    status: 200,
                    headers: { "content-type": "application/xml" },
                }),
            );

            // Act
            const response =
                await getTedENoticeClient().validate(validationInput);

            // Assert
            expect(response).toEqual({
                status: 200,
                contentType: "application/xml",
                body: "<svrl:schematron-output/>",
            });
            expect(requestedUrl()).toBe(
                "https://ted.example.test/api/v3/notices/validate",
            );
            expect(requestInit().method).toBe("POST");
            expect(requestInit().headers).toEqual({
                "Content-Type": "application/json",
                Accept: "application/xml",
                Authorization: `Bearer ${apiKey}`,
            });
            expect(JSON.parse(String(requestInit().body))).toEqual({
                notice: Buffer.from(noticeXml, "utf8").toString("base64"),
                language: validationInput.language,
                validationMode: validationInput.validationMode,
            });
        });

        it("returns a validation report sent back with HTTP 400 as an outcome", async () => {
            // Arrange
            fetchMock.mockResolvedValue(
                jsonResponse({ message: "XSD failure" }, 400),
            );

            // Act
            const response =
                await getTedENoticeClient().validate(validationInput);

            // Assert
            expect(response.status).toBe(400);
            expect(response.body).toBe(
                JSON.stringify({ message: "XSD failure" }),
            );
        });

        it("submits the notice as multipart and returns the accepted response", async () => {
            // Arrange
            fetchMock.mockResolvedValue(jsonResponse({ success: true }, 201));

            // Act
            const response =
                await getTedENoticeClient().submit(submissionInput);

            // Assert
            expect(response.status).toBe(201);
            expect(response.body).toBe(JSON.stringify({ success: true }));
            expect(requestedUrl()).toBe(
                "https://ted.example.test/api/v3/notices/submit",
            );
            expect(requestInit().body).toBeInstanceOf(FormData);
            expect(requestInit().headers).toEqual({
                Accept: "application/json",
                Authorization: `Bearer ${apiKey}`,
            });
        });

        it("looks a notice up by its identifier", async () => {
            // Arrange
            fetchMock.mockResolvedValue(jsonResponse([], 200));

            // Act
            const response = await getTedENoticeClient().getNoticeStatus({
                noticeId,
            });

            // Assert
            expect(response.status).toBe(200);
            expect(requestedUrl()).toBe(
                `https://ted.example.test/api/v3/notices?id=${noticeId}`,
            );
            expect(requestInit().method).toBe("GET");
        });

        it("returns the rendered PDF as the response bytes", async () => {
            // Arrange
            const pdfBytes = Buffer.from("%PDF-1.7 rendered");
            fetchMock.mockResolvedValue(
                new Response(pdfBytes, {
                    status: 200,
                    headers: { "content-type": "application/pdf" },
                }),
            );

            // Act
            const response = await getTedENoticeClient().renderNotice({
                noticeXml,
                language: "bg",
            });

            // Assert
            expect(response.contentType).toBe("application/pdf");
            expect(response.content.equals(pdfBytes)).toBe(true);
            expect(requestedUrl()).toBe(
                "https://ted.example.test/api/v3/notices/render",
            );
        });

        it("renders the notice again under SDK 1.16 when TED does not know the notice's SDK version", async () => {
            // Arrange
            const sdkNoticeXml =
                "<ContractNotice><cbc:CustomizationID>eforms-sdk-1.14</cbc:CustomizationID></ContractNotice>";
            const pdfBytes = Buffer.from("%PDF-1.4 rendered");
            fetchMock
                .mockResolvedValueOnce(
                    jsonResponse(
                        {
                            errorCode: 400,
                            message: "Sdk version 1.14 does not exist",
                        },
                        400,
                    ),
                )
                .mockResolvedValueOnce(
                    new Response(pdfBytes, {
                        status: 200,
                        headers: { "content-type": "application/pdf" },
                    }),
                );

            // Act
            const response = await getTedENoticeClient().renderNotice({
                noticeXml: sdkNoticeXml,
                language: "bg",
            });

            // Assert
            expect(response.content.equals(pdfBytes)).toBe(true);
            expect(fetchMock).toHaveBeenCalledTimes(2);
            const retriedFile = JSON.parse(String(requestInit(1).body)).file;
            expect(Buffer.from(retriedFile, "base64").toString("utf8")).toBe(
                "<ContractNotice><cbc:CustomizationID>eforms-sdk-1.16</cbc:CustomizationID></ContractNotice>",
            );
        });
    });

    describe("failure", () => {
        it("aborts a request that outlasts the default timeout", async () => {
            // Arrange
            vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
            fetchMock.mockImplementation(
                (_input, init) =>
                    new Promise<Response>((_resolve, reject) => {
                        init?.signal?.addEventListener("abort", () =>
                            reject(init.signal?.reason),
                        );
                    }),
            );
            const outcome = captureError(
                getTedENoticeClient().validate(validationInput),
            );

            // Act
            await vi.advanceTimersByTimeAsync(30_000);
            const error = await outcome;

            // Assert
            expect(error).toBeInstanceOf(Error);
            expect((error as Error).message).toBe(
                "TED API request to /v3/notices/validate timed out after 30000ms.",
            );
        });

        it("aborts a request that outlasts the configured timeout", async () => {
            // Arrange
            vi.stubEnv("TED_REQUEST_TIMEOUT_MILLISECONDS", "1500");
            vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
            fetchMock.mockImplementation(
                (_input, init) =>
                    new Promise<Response>((_resolve, reject) => {
                        init?.signal?.addEventListener("abort", () =>
                            reject(init.signal?.reason),
                        );
                    }),
            );
            const outcome = captureError(
                getTedENoticeClient().validate(validationInput),
            );

            // Act
            await vi.advanceTimersByTimeAsync(1500);
            const error = await outcome;

            // Assert
            expect((error as Error).message).toBe(
                "TED API request to /v3/notices/validate timed out after 1500ms.",
            );
        });

        it("throws for a validation status outside the outcome set, with the response body", async () => {
            // Arrange
            fetchMock.mockResolvedValue(
                new Response("Service down", { status: 500 }),
            );

            // Act
            const error = await captureError(
                getTedENoticeClient().validate(validationInput),
            );

            // Assert
            expect(error).toBeInstanceOf(Error);
            expect((error as Error).message).toBe(
                "TED API request to /v3/notices/validate failed with status 500: Service down",
            );
        });

        it("truncates a long error body in the thrown message", async () => {
            // Arrange
            const longBody = "x".repeat(600);
            fetchMock.mockResolvedValue(
                new Response(longBody, { status: 503 }),
            );

            // Act
            const error = await captureError(
                getTedENoticeClient().validate(validationInput),
            );

            // Assert
            expect((error as Error).message).toBe(
                `TED API request to /v3/notices/validate failed with status 503: ${"x".repeat(500)}…`,
            );
        });

        it("throws a submission TED answers with a non-outcome status without marking its outcome unknown", async () => {
            // Arrange
            fetchMock.mockResolvedValue(
                new Response("duplicate", { status: 409 }),
            );

            // Act
            const error = await captureError(
                getTedENoticeClient().submit(submissionInput),
            );

            // Assert
            expect((error as Error).message).toBe(
                "TED API request to /v3/notices/submit failed with status 409: duplicate",
            );
            expect(error).not.toBeInstanceOf(TedSubmissionOutcomeUnknownError);
        });

        it("rethrows a submission that never reached TED", async () => {
            // Arrange
            const connectionError = new TypeError("fetch failed", {
                cause: networkError("ECONNREFUSED"),
            });
            rejectingFetchWith(connectionError);

            // Act
            const error = await captureError(
                getTedENoticeClient().submit(submissionInput),
            );

            // Assert
            expect(error).toBe(connectionError);
        });

        it("rethrows a submission whose aggregated connect error never reached TED", async () => {
            // Arrange
            const aggregateError = new AggregateError(
                [networkError("ENOTFOUND")],
                "all lookups failed",
            );
            rejectingFetchWith(aggregateError);

            // Act
            const error = await captureError(
                getTedENoticeClient().submit(submissionInput),
            );

            // Assert
            expect(error).toBe(aggregateError);
        });

        it("rethrows a submission whose never-transmitted code sits in a nested cause", async () => {
            // Arrange
            const nestedError = new Error("wrapper", {
                cause: new Error("inner", {
                    cause: networkError("EHOSTUNREACH"),
                }),
            });
            rejectingFetchWith(nestedError);

            // Act
            const error = await captureError(
                getTedENoticeClient().submit(submissionInput),
            );

            // Assert
            expect(error).toBe(nestedError);
        });

        it("reports a submission whose response was lost as an outcome the caller cannot retry", async () => {
            // Arrange
            const lostResponse = new TypeError("fetch failed", {
                cause: networkError("ECONNRESET"),
            });
            rejectingFetchWith(lostResponse);

            // Act
            const error = await captureError(
                getTedENoticeClient().submit(submissionInput),
            );

            // Assert
            expect(error).toBeInstanceOf(TedSubmissionOutcomeUnknownError);
            expect((error as Error).cause).toBe(lostResponse);
        });

        it("reports a submission that failed with a non-error value as an outcome the caller cannot retry", async () => {
            // Arrange
            rejectingFetchWith("socket closed");

            // Act
            const error = await captureError(
                getTedENoticeClient().submit(submissionInput),
            );

            // Assert
            expect(error).toBeInstanceOf(TedSubmissionOutcomeUnknownError);
            expect((error as Error).cause).toBe("socket closed");
        });

        it("throws a render that TED answers with a status other than 200, with its body", async () => {
            // Arrange
            fetchMock.mockResolvedValue(
                new Response(JSON.stringify({ error: "still rendering" }), {
                    status: 202,
                }),
            );

            // Act
            const error = await captureError(
                getTedENoticeClient().renderNotice({
                    noticeXml,
                    language: "bg",
                }),
            );

            // Assert
            expect((error as Error).message).toBe(
                `TED API request to /v3/notices/render failed with status 202: ${JSON.stringify({ error: "still rendering" })}`,
            );
        });

        it("throws a render rejected with HTTP 400 for another reason without rendering it again", async () => {
            // Arrange
            const rejection = { errorCode: 400, message: "Invalid notice" };
            fetchMock.mockResolvedValue(jsonResponse(rejection, 400));

            // Act
            const error = await captureError(
                getTedENoticeClient().renderNotice({
                    noticeXml,
                    language: "bg",
                }),
            );

            // Assert
            expect((error as Error).message).toBe(
                `TED API request to /v3/notices/render failed with status 400: ${JSON.stringify(rejection)}`,
            );
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it("throws when TED does not know the fallback SDK version either", async () => {
            // Arrange
            const rejection = {
                errorCode: 400,
                message: "Sdk version 1.16 does not exist",
            };
            fetchMock.mockImplementation(async () =>
                jsonResponse(rejection, 400),
            );

            // Act
            const error = await captureError(
                getTedENoticeClient().renderNotice({
                    noticeXml,
                    language: "bg",
                }),
            );

            // Assert
            expect((error as Error).message).toBe(
                `TED API request to /v3/notices/render failed with status 400: ${JSON.stringify(rejection)}`,
            );
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });
});

import { describe, expect, it } from "vitest";

import {
    isCvsErrorBody,
    parseCvsXsdErrorIssues,
} from "../../application/providers/eforms/cvs-error-report";

// The exact XSD-stage error body returned by the TED preview CVS (HTTP 400).
const xsdErrorBody = JSON.stringify({
    errorCode: 400,
    message:
        'The notice is an invalid XML against its XSD. See below the full error:\n[{"line":44,"column":27,"message":"cvc-complex-type.2.4.a: Invalid content was found starting with element ProcurementProject. NoticeLanguageCode is expected."}]',
    timestamp: "2026-07-03T12:21:56Z",
});

describe("isCvsErrorBody", () => {
    describe("success", () => {
        it("returns true for a JSON content type", () => {
            // Arrange
            const contentType = "application/json";

            // Act
            const result = isCvsErrorBody(contentType, xsdErrorBody);

            // Assert
            expect(result).toBe(true);
        });

        it("returns true for a JSON body when the content type is missing", () => {
            // Arrange
            const contentType = null;

            // Act
            const result = isCvsErrorBody(contentType, xsdErrorBody);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for an XML SVRL body", () => {
            // Arrange
            const contentType = "application/xml";
            const body = "<svrl:schematron-output />";

            // Act
            const result = isCvsErrorBody(contentType, body);

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("parseCvsXsdErrorIssues", () => {
    describe("success", () => {
        it("emits one report-level error per embedded XSD error with its position", () => {
            // Act
            const issues = parseCvsXsdErrorIssues(xsdErrorBody);

            // Assert
            expect(issues).toHaveLength(1);
            expect(issues[0].severity).toBe("error");
            expect(issues[0].ruleId).toBe("XSD");
            expect(issues[0].nodeKey).toBeUndefined();
            expect(issues[0].rawMessage).toContain("ProcurementProject");
            expect(issues[0].rawMessage).toContain("line 44, column 27");
        });

        it("falls back to the top-level message when no error array is embedded", () => {
            // Arrange
            const body = JSON.stringify({
                errorCode: 400,
                message: "The notice could not be processed.",
            });

            // Act
            const issues = parseCvsXsdErrorIssues(body);

            // Assert
            expect(issues).toEqual([
                {
                    severity: "error",
                    ruleId: "XSD",
                    rawMessage: "The notice could not be processed.",
                },
            ]);
        });

        it("falls back to the raw body when it is not JSON", () => {
            // Arrange
            const body = "Bad Gateway";

            // Act
            const issues = parseCvsXsdErrorIssues(body);

            // Assert
            expect(issues[0].rawMessage).toBe("Bad Gateway");
        });

        it("uses the whole JSON body as the message when the body carries none", () => {
            // Arrange
            const body = JSON.stringify({ errorCode: 400 });

            // Act
            const issues = parseCvsXsdErrorIssues(body);

            // Assert
            expect(issues[0].rawMessage).toBe(body);
        });

        it("reports an embedded error without a message with the top-level message and its line", () => {
            // Arrange
            const message = 'Notice rejected [{"line":3}]';
            const body = JSON.stringify({ message });

            // Act
            const issues = parseCvsXsdErrorIssues(body);

            // Assert
            expect(issues[0].rawMessage).toBe(`${message} (line 3)`);
        });

        it("reports an embedded error without a position as its bare message", () => {
            // Arrange
            const body = JSON.stringify({
                message: 'Notice rejected [{"message":"Unknown element"}]',
            });

            // Act
            const issues = parseCvsXsdErrorIssues(body);

            // Assert
            expect(issues[0].rawMessage).toBe("Unknown element");
        });

        it("keeps the whole message when the bracketed text after it is not a JSON error list", () => {
            // Arrange
            const message = "Notice rejected [unterminated";
            const body = JSON.stringify({ message });

            // Act
            const issues = parseCvsXsdErrorIssues(body);

            // Assert
            expect(issues).toEqual([
                {
                    severity: "error",
                    ruleId: "XSD",
                    rawMessage: message,
                },
            ]);
        });
    });
});

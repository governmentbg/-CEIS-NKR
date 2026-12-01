import { describe, expect, it } from "vitest";

import { redactLogData } from "../../redact-log-data";

const redactedValue = "[REDACTED]";

function nest(value: unknown, levels: number): unknown {
    let nested = value;
    for (let level = 0; level < levels; level++) {
        nested = { level: nested };
    }

    return nested;
}

describe("redactLogData", () => {
    describe("success", () => {
        it("normalizes every key and redacts the values under sensitive ones", () => {
            // Arrange
            const userName = "Ana";
            const input = {
                userName,
                accessToken: "token-value",
                "set-cookie": "session=1",
            };

            // Act
            const result = redactLogData(input);

            // Assert
            expect(result).toEqual({
                user_name: userName,
                access_token: redactedValue,
                set_cookie: redactedValue,
            });
        });

        it("serializes an error together with its redacted cause", () => {
            // Arrange
            const message = "Sign-in failed";
            const error = new Error(message, {
                cause: { password: "secret-password" },
            });

            // Act
            const result = redactLogData(error);

            // Assert
            expect(result).toEqual({
                name: error.name,
                message,
                stack: error.stack,
                cause: { password: redactedValue },
            });
        });

        it("redacts the records inside an array and keeps its primitive items", () => {
            // Arrange
            const plainItem = "plain";
            const input = [{ privateKey: "key-material" }, plainItem];

            // Act
            const result = redactLogData(input);

            // Assert
            expect(result).toEqual([{ private_key: redactedValue }, plainItem]);
        });

        it("replaces a value nested deeper than the maximum depth with a marker", () => {
            // Arrange
            const input = nest("leaf", 10);

            // Act
            const result = redactLogData(input);

            // Assert
            expect(result).toEqual(nest("[MAX_DEPTH]", 9));
        });

        it("returns an absent value unchanged", () => {
            // Arrange
            const nullValue = null;
            const undefinedValue = undefined;

            // Act
            const nullResult = redactLogData(nullValue);
            const undefinedResult = redactLogData(undefinedValue);

            // Assert
            expect(nullResult).toBeNull();
            expect(undefinedResult).toBeUndefined();
        });
    });
});

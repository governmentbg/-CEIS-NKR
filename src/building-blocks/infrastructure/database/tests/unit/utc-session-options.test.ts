import { describe, expect, it } from "vitest";

import { createUtcSessionPoolConfig } from "../../utc-session-options";

const conflictingOptionsMessage =
    "DATABASE_URL must not set `options`: it would override the UTC session time zone.";

describe("createUtcSessionPoolConfig", () => {
    describe("success", () => {
        it.each([
            [
                "a URL",
                "postgresql://user:p%40ss@localhost:5432/registry?schema=public",
            ],
            [
                "a URL with an empty host and a socket host parameter",
                "postgresql://user:password@/registry?host=/var/run/postgresql",
            ],
            ["a Unix socket path", "/var/run/postgresql registry"],
        ])(
            "keeps %s and adds the UTC session time zone",
            (_form, connectionString) => {
                // Arrange
                const expectedOptions = "-c TimeZone=UTC";

                // Act
                const config = createUtcSessionPoolConfig(connectionString);

                // Assert
                expect(config).toEqual({
                    connectionString,
                    options: expectedOptions,
                });
            },
        );
    });

    describe("failure", () => {
        it.each([
            [
                "a URL",
                "postgresql://user:password@localhost:5432/registry?options=-c%20TimeZone%3DEurope%2FSofia",
            ],
            [
                "a URL with an empty host",
                "postgresql://user:password@/registry?host=/var/run/postgresql&options=-c%20TimeZone%3DEurope%2FSofia",
            ],
            [
                "a relative connection string",
                "?host=/var/run/postgresql&options=-c%20TimeZone%3DEurope%2FSofia",
            ],
            [
                "a URL with an unencoded space",
                "postgresql://user:password@localhost:5432/registry?options=-c TimeZone=Europe/Sofia",
            ],
        ])("rejects options set by %s", (_form, connectionString) => {
            // Arrange
            const expectedMessage = conflictingOptionsMessage;

            // Act
            const createConfig = () =>
                createUtcSessionPoolConfig(connectionString);

            // Assert
            expect(createConfig).toThrow(expectedMessage);
        });

        it("rejects an unparsable connection string without echoing it", () => {
            // Arrange
            const password = "s3cret";
            const connectionString = `postgresql://user:${password}@local host:99999/registry`;

            // Act
            const createConfig = () =>
                createUtcSessionPoolConfig(connectionString);

            // Assert
            expect(createConfig).toThrow(
                "DATABASE_URL is not a valid connection string.",
            );
            expect(createConfig).not.toThrow(password);
        });
    });
});

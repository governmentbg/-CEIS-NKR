const utcSessionOptions = "-c TimeZone=UTC";

export type UtcSessionPoolConfig = {
    readonly connectionString: string;
    readonly options: string;
};

// The pg adapter sends timestamps as UTC wall time without an offset and drops
// the offset Postgres returns, so a session in any other time zone would shift
// every stored timestamp by that zone's offset. Every PrismaPg client that
// writes to a deployed database must be built from this config. pg lets an
// `options` parameter in the connection string override the explicit one, so
// such a URL is rejected rather than allowed to drop the UTC setting.
export function createUtcSessionPoolConfig(
    connectionString: string,
): UtcSessionPoolConfig {
    if (hasOptionsParameter(connectionString)) {
        throw new Error(
            "DATABASE_URL must not set `options`: it would override the UTC session time zone.",
        );
    }

    return { connectionString, options: utcSessionOptions };
}

// Mirrors how pg-connection-string reads a connection string, so every form pg
// accepts is checked: a leading "/" is a Unix socket path that carries no query
// parameters, and URLs resolve against pg's own base with its empty-host retry.
function hasOptionsParameter(connectionString: string): boolean {
    if (connectionString.startsWith("/")) {
        return false;
    }

    return parseConnectionUrl(encodeLikePg(connectionString)).searchParams.has(
        "options",
    );
}

function encodeLikePg(connectionString: string): string {
    if (!/ |%[^a-f0-9]|%[a-f0-9][^a-f0-9]/i.test(connectionString)) {
        return connectionString;
    }

    return encodeURI(connectionString).replace(/%25(\d\d)/g, "%$1");
}

function parseConnectionUrl(connectionString: string): URL {
    const pgBaseUrl = "postgres://base";

    try {
        return new URL(connectionString, pgBaseUrl);
    } catch {
        try {
            return new URL(
                connectionString.replace("@/", "@___DUMMY___/"),
                pgBaseUrl,
            );
        } catch {
            throw new Error("DATABASE_URL is not a valid connection string.");
        }
    }
}

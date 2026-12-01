import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

// Creates and drops the integration test database at the start/end of the run.
// CREATE/DROP DATABASE cannot run on the database being created, so they use a
// dedicated maintenance connection (TEST_DATABASE_MAINTENANCE_URL, e.g. the
// always-present `postgres` database). The target database NAME is parsed from
// DATABASE_URL so create/drop always act on exactly the database the tests use.

function getMaintenanceConnectionString(): string {
    const connectionString = process.env.TEST_DATABASE_MAINTENANCE_URL;

    if (!connectionString) {
        throw new Error(
            "TEST_DATABASE_MAINTENANCE_URL is not set. Configure .env.test with a " +
                "maintenance connection (e.g. the 'postgres' database) used only to " +
                "create and drop the test database.",
        );
    }

    return connectionString;
}

function getTestDatabaseName(): string {
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
        throw new Error(
            "DATABASE_URL is not set. Configure .env.test to point at a dedicated test database.",
        );
    }

    const name = decodeURIComponent(
        new URL(databaseUrl).pathname.replace(/^\//, ""),
    );

    if (!name) {
        throw new Error("DATABASE_URL does not include a database name.");
    }

    return name;
}

function quoteIdentifier(identifier: string): string {
    return `"${identifier.replace(/"/g, '""')}"`;
}

async function withMaintenanceClient(
    work: (client: PrismaClient) => Promise<void>,
): Promise<void> {
    const client = new PrismaClient({
        adapter: new PrismaPg({
            connectionString: getMaintenanceConnectionString(),
        }),
    });

    try {
        await work(client);
    } finally {
        await client.$disconnect();
    }
}

async function terminateConnections(
    client: PrismaClient,
    databaseName: string,
): Promise<void> {
    await client.$executeRaw`
        SELECT pg_terminate_backend(pid)
        FROM pg_stat_activity
        WHERE datname = ${databaseName} AND pid <> pg_backend_pid()`;
}

export async function createTestDatabase(): Promise<void> {
    const databaseName = getTestDatabaseName();
    const quotedName = quoteIdentifier(databaseName);

    await withMaintenanceClient(async (client) => {
        await terminateConnections(client, databaseName);
        await client.$executeRawUnsafe(
            `DROP DATABASE IF EXISTS ${quotedName} WITH (FORCE)`,
        );
        await client.$executeRawUnsafe(`CREATE DATABASE ${quotedName}`);
    });
}

export async function dropTestDatabase(): Promise<void> {
    const databaseName = getTestDatabaseName();
    const quotedName = quoteIdentifier(databaseName);

    await withMaintenanceClient(async (client) => {
        await terminateConnections(client, databaseName);
        await client.$executeRawUnsafe(
            `DROP DATABASE IF EXISTS ${quotedName} WITH (FORCE)`,
        );
    });
}

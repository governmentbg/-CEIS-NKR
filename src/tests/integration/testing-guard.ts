// Safety net for destructive test setup (migrations, truncation). Refuses to run
// unless the target is clearly a testing database — critical for a national
// registry where pointing tests at the wrong database would be catastrophic.
export function assertTestingDatabase(): void {
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
        throw new Error(
            "DATABASE_URL is not set. Configure .env.test to point at a dedicated test database.",
        );
    }

    if (!/test/i.test(databaseUrl)) {
        throw new Error(
            "Refusing destructive test setup: DATABASE_URL must reference a " +
                "database whose name contains 'test'.",
        );
    }
}

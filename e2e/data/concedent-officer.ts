// Test-only credentials for a database that `pnpm e2e:prepare` recreates on
// every run; they exist nowhere else. Kept apart from the seed so specs can
// import them without pulling in the nomenclature JSON, which Playwright's
// loader refuses to import without an import attribute.
export const concedentOfficer = {
    userId: "e2e0ff1c-0000-7000-8000-000000000001",
    organizationId: "e2e0ff1c-0000-7000-8000-000000000002",
    concedentId: "e2e0ff1c-0000-7000-8000-000000000003",
    employeeId: "e2e0ff1c-0000-7000-8000-000000000004",
    accountId: "e2e0ff1c-0000-7000-8000-000000000005",
    concedentContactDetailsId: "e2e0ff1c-0000-7000-8000-000000000006",
    serviceContactDetailsId: "e2e0ff1c-0000-7000-8000-000000000007",
    email: "e2e-officer@example.test",
    password: "E2e-Officer-Password-1",
    storageState: "e2e/.auth/concedent-officer.json",
} as const;

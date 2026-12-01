import { describe, expect, it } from "vitest";

import {
    type ApplicationLogModuleType,
    type ApplicationLogOperationType,
    applicationLogModuleType,
    applicationLogOperationType,
    applicationLogService,
} from "@/building-blocks/application-log";
import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";

import {
    applicationLogSearchScope,
    defaultApplicationLogPageSize,
} from "../../domain/application-log-search";
import {
    type ApplicationLogListQuery,
    applicationLogReadOnlyRepository,
} from "../../infrastructure/application-log-read-only-repository";

type LogActor = {
    readonly marker: string;
    readonly userId: string;
    readonly email: string;
};

const baseQuery = {
    page: 1,
    pageSize: defaultApplicationLogPageSize,
    order: "asc",
    searchScope: applicationLogSearchScope.context,
} as const satisfies Partial<ApplicationLogListQuery>;

function buildQuery(
    overrides: Partial<ApplicationLogListQuery>,
): ApplicationLogListQuery {
    return { ...baseQuery, ...overrides };
}

// Entries are never cleared between tests, so each case tags the rows it writes
// with a unique marker in the context and narrows its query down to that marker.
async function createLogActor(): Promise<LogActor> {
    const email = uniqueEmail("applog-reader");
    const { employeeUserId } = await createConcedent({
        organizationName: uniqueName("AppLogRead Municipality"),
        concedentName: uniqueName("AppLogRead Concedent"),
        invitationEmail: email,
    });

    return { marker: uniqueName("marker"), userId: employeeUserId, email };
}

// Written straight to the table so `createdAt` is explicit: the service leaves
// it to the database clock, which cannot separate two entries written in the
// same millisecond and would make the ordering assertions flaky.
function writeEntryAt(input: {
    readonly actor: LogActor;
    readonly createdAt: Date;
    readonly context: Record<string, unknown>;
    readonly moduleType?: ApplicationLogModuleType;
    readonly operationType?: ApplicationLogOperationType;
    readonly ipAddress?: string;
}) {
    return prisma.applicationLogEntry.create({
        data: {
            id: createUuid(),
            moduleType: input.moduleType ?? applicationLogModuleType.user,
            operationType:
                input.operationType ?? applicationLogOperationType.logIn,
            createdByUserId: input.actor.userId,
            createdAt: input.createdAt,
            context: { marker: input.actor.marker, ...input.context },
            ipAddress: input.ipAddress ?? null,
        },
    });
}

// Entries survive between runs, so a fixed address would let rows from an
// earlier run satisfy the assertions. `2001:db8::/32` is the documentation
// range, which no real caller can ever come from.
function uniqueIpAddress(): string {
    const suffix = createUuid().replace(/-/g, "").slice(0, 8);

    return `2001:db8::${suffix.slice(0, 4)}:${suffix.slice(4)}`;
}

const january = new Date("2026-01-15T09:00:00.000Z");
const february = new Date("2026-02-15T09:00:00.000Z");
const march = new Date("2026-03-15T09:00:00.000Z");

describe("applicationLogReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it("returns the actor's name and email alongside the entry written by the log service", async () => {
            // Arrange
            const actor = await createLogActor();
            const ipAddress = "203.0.113.7";
            await applicationLogService.log({
                moduleType: applicationLogModuleType.user,
                operationType: applicationLogOperationType.logIn,
                createdByUserId: actor.userId,
                ipAddress,
                context: { marker: actor.marker },
            });

            // Act
            const result = await applicationLogReadOnlyRepository.findAll(
                buildQuery({ search: actor.marker }),
            );

            // Assert
            expect(result.total).toBe(1);
            expect(result.items[0]).toMatchObject({
                createdByUserId: actor.userId,
                createdByUserEmail: actor.email,
                createdByUserName: "Concedent Administrator",
                moduleType: applicationLogModuleType.user,
                operationType: applicationLogOperationType.logIn,
                ipAddress,
                context: { marker: actor.marker },
            });
        });

        it("orders by newest first when no sort column is selected", async () => {
            // Arrange
            const actor = await createLogActor();
            await writeEntryAt({
                actor,
                createdAt: january,
                context: { step: "first" },
            });
            await writeEntryAt({
                actor,
                createdAt: march,
                context: { step: "second" },
            });

            // Act
            const result = await applicationLogReadOnlyRepository.findAll(
                buildQuery({ search: actor.marker }),
            );

            // Assert
            expect(
                result.items.map((entry) => entry.context?.step),
            ).toStrictEqual(["second", "first"]);
        });

        it("orders by the requested column and direction", async () => {
            // Arrange
            const actor = await createLogActor();
            await writeEntryAt({
                actor,
                createdAt: march,
                context: { step: "second" },
            });
            await writeEntryAt({
                actor,
                createdAt: january,
                context: { step: "first" },
            });

            // Act
            const result = await applicationLogReadOnlyRepository.findAll(
                buildQuery({ search: actor.marker, sortBy: "createdAt" }),
            );

            // Assert
            expect(
                result.items.map((entry) => entry.context?.step),
            ).toStrictEqual(["first", "second"]);
        });

        it("filters by module and action", async () => {
            // Arrange
            const actor = await createLogActor();
            await writeEntryAt({ actor, createdAt: january, context: {} });
            await writeEntryAt({
                actor,
                createdAt: january,
                context: {},
                moduleType: applicationLogModuleType.concedent,
                operationType: applicationLogOperationType.createConcedent,
            });

            // Act
            const result = await applicationLogReadOnlyRepository.findAll(
                buildQuery({
                    search: actor.marker,
                    moduleType: applicationLogModuleType.concedent,
                    operationType: applicationLogOperationType.createConcedent,
                }),
            );

            // Assert
            expect(result.total).toBe(1);
            expect(result.items[0]?.moduleType).toBe(
                applicationLogModuleType.concedent,
            );
        });

        it("keeps only the entries inside the requested range, including both bounds", async () => {
            // Arrange
            const actor = await createLogActor();
            await writeEntryAt({
                actor,
                createdAt: january,
                context: { step: "before" },
            });
            await writeEntryAt({
                actor,
                createdAt: february,
                context: { step: "inside" },
            });
            await writeEntryAt({
                actor,
                createdAt: march,
                context: { step: "after" },
            });

            // Act
            const result = await applicationLogReadOnlyRepository.findAll(
                buildQuery({
                    search: actor.marker,
                    createdFrom: february,
                    createdTo: february,
                }),
            );

            // Assert
            expect(result.total).toBe(1);
            expect(result.items[0]?.context?.step).toBe("inside");
        });

        it("matches the term against the user's email", async () => {
            // Arrange
            const actor = await createLogActor();
            const written = await writeEntryAt({
                actor,
                createdAt: january,
                context: {},
            });

            // Act
            const result = await applicationLogReadOnlyRepository.findAll(
                buildQuery({
                    search: actor.email,
                    searchScope: applicationLogSearchScope.user,
                }),
            );

            // Assert
            // Registering the actor and accepting their invitation log entries
            // of their own, so the match covers more than the entry written here.
            expect(result.items.map((entry) => entry.id)).toContain(written.id);
            expect(
                result.items.every(
                    (entry) => entry.createdByUserId === actor.userId,
                ),
            ).toBe(true);
        });

        it("matches the term against the IP address", async () => {
            // Arrange
            const actor = await createLogActor();
            const ipAddress = uniqueIpAddress();
            const written = await writeEntryAt({
                actor,
                createdAt: january,
                context: {},
                ipAddress,
            });

            // Act
            const result = await applicationLogReadOnlyRepository.findAll(
                buildQuery({
                    search: ipAddress,
                    searchScope: applicationLogSearchScope.ipAddress,
                }),
            );

            // Assert
            expect(result.items.map((entry) => entry.id)).toContain(written.id);
            expect(
                result.items.every((entry) => entry.ipAddress === ipAddress),
            ).toBe(true);
        });

        it("treats a wildcard character in the term as a literal", async () => {
            // Arrange
            const actor = await createLogActor();
            await writeEntryAt({ actor, createdAt: january, context: {} });
            const termWithWildcard = `${actor.marker.slice(0, 4)}%${actor.marker.slice(4)}`;

            // Act
            const result = await applicationLogReadOnlyRepository.findAll(
                buildQuery({ search: termWithWildcard }),
            );

            // Assert
            expect(result.total).toBe(0);
        });

        it("clamps a page past the end onto the last page", async () => {
            // Arrange
            const actor = await createLogActor();
            await writeEntryAt({ actor, createdAt: january, context: {} });

            // Act
            const result = await applicationLogReadOnlyRepository.findAll(
                buildQuery({ search: actor.marker, page: 99 }),
            );

            // Assert
            expect(result.page).toBe(1);
            expect(result.totalPages).toBe(1);
            expect(result.items).toHaveLength(1);
        });

        it("returns the requested page of a multi-page result", async () => {
            // Arrange
            const actor = await createLogActor();
            const pageSize = 1;
            await writeEntryAt({
                actor,
                createdAt: january,
                context: { step: "first" },
            });
            await writeEntryAt({
                actor,
                createdAt: march,
                context: { step: "second" },
            });

            // Act
            const result = await applicationLogReadOnlyRepository.findAll(
                buildQuery({
                    search: actor.marker,
                    sortBy: "createdAt",
                    page: 2,
                    pageSize,
                }),
            );

            // Assert
            expect(result.total).toBe(2);
            expect(result.totalPages).toBe(2);
            expect(result.items[0]?.context?.step).toBe("second");
        });
    });
});

describe("applicationLogReadOnlyRepository.findAllForExport", () => {
    describe("success", () => {
        it("returns no more rows than the requested cap", async () => {
            // Arrange
            const actor = await createLogActor();
            const limit = 2;
            await writeEntryAt({ actor, createdAt: january, context: {} });
            await writeEntryAt({ actor, createdAt: february, context: {} });
            await writeEntryAt({ actor, createdAt: march, context: {} });

            // Act
            const entries =
                await applicationLogReadOnlyRepository.findAllForExport(
                    buildQuery({ search: actor.marker }),
                    limit,
                );

            // Assert
            expect(entries).toHaveLength(limit);
        });
    });
});

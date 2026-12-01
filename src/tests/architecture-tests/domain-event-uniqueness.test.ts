import { describe, expect, it } from "vitest";

// `import.meta.glob` is a Vite/Vitest build-time API that is not part of the
// default `ImportMeta` typings (this project pulls Next.js types, not
// `vite/client`). Declare just the eager-glob signature we use so the call
// stays strictly typed without widening anything globally.
declare global {
    interface ImportMeta {
        glob(
            pattern: string,
            options: { eager: true },
        ): Record<string, Record<string, unknown>>;
    }
}

type DiscoveredValue = {
    readonly value: string;
    readonly path: string;
};

// Returns the values that appear in more than one source file, mapped to every
// path that declares them. An empty map means every value is unique.
function findDuplicates(
    entries: readonly DiscoveredValue[],
): Map<string, string[]> {
    const pathsByValue = new Map<string, string[]>();
    for (const { value, path } of entries) {
        const paths = pathsByValue.get(value) ?? [];
        paths.push(path);
        pathsByValue.set(value, paths);
    }

    const duplicates = new Map<string, string[]>();
    for (const [value, paths] of pathsByValue) {
        if (paths.length > 1) {
            duplicates.set(value, paths);
        }
    }
    return duplicates;
}

function formatDuplicates(duplicates: Map<string, string[]>): string {
    return Array.from(duplicates.entries())
        .map(
            ([value, paths]) =>
                `  "${value}" declared in:\n    ${paths.join("\n    ")}`,
        )
        .join("\n");
}

function isDomainEventDefinition(value: unknown): value is { type: string } {
    return (
        typeof value === "object" &&
        value !== null &&
        typeof (value as { type?: unknown }).type === "string" &&
        typeof (value as { create?: unknown }).create === "function"
    );
}

function isDomainEventHandler(value: unknown): value is { name: string } {
    return (
        typeof value === "object" &&
        value !== null &&
        typeof (value as { name?: unknown }).name === "string" &&
        typeof (value as { eventType?: unknown }).eventType === "string" &&
        typeof (value as { handle?: unknown }).handle === "function"
    );
}

function discover(
    modules: Record<string, Record<string, unknown>>,
    matches: (value: unknown) => boolean,
    getValue: (value: unknown) => string,
): DiscoveredValue[] {
    const entries: DiscoveredValue[] = [];
    for (const [path, moduleNamespace] of Object.entries(modules)) {
        for (const exported of Object.values(moduleNamespace)) {
            if (matches(exported)) {
                entries.push({ value: getValue(exported), path });
            }
        }
    }
    return entries;
}

// Auto-discovery: every event definition file and every handler file is loaded
// from the filesystem at test time, so new events/handlers are covered without
// touching this spec. The glob patterns must be string literals for Vite to
// resolve them statically.
const eventDefinitionModules = import.meta.glob("/src/**/domain-events.ts", {
    eager: true,
});
const handlerModules = import.meta.glob(
    "/src/**/application/domain-event-handlers/*.ts",
    { eager: true },
);

const eventTypes = discover(
    eventDefinitionModules,
    isDomainEventDefinition,
    (value) => (value as { type: string }).type,
);
const handlerNames = discover(
    handlerModules,
    isDomainEventHandler,
    (value) => (value as { name: string }).name,
);

describe("domain event type uniqueness", () => {
    describe("success", () => {
        it("discovers at least one domain event definition", () => {
            // Assert — guards against a glob that silently matches nothing.
            expect(eventTypes.length).toBeGreaterThan(0);
        });

        it("assigns every domain event a unique type", () => {
            // Act
            const duplicates = findDuplicates(eventTypes);

            // Assert
            expect(
                Array.from(duplicates.keys()),
                `Duplicate domain event types found:\n${formatDuplicates(duplicates)}`,
            ).toEqual([]);
        });
    });
});

describe("domain event handler name uniqueness", () => {
    describe("success", () => {
        it("discovers at least one domain event handler", () => {
            // Assert — guards against a glob that silently matches nothing.
            expect(handlerNames.length).toBeGreaterThan(0);
        });

        it("assigns every domain event handler a unique name", () => {
            // Act
            const duplicates = findDuplicates(handlerNames);

            // Assert
            expect(
                Array.from(duplicates.keys()),
                `Duplicate domain event handler names found:\n${formatDuplicates(duplicates)}`,
            ).toEqual([]);
        });
    });
});

describe("findDuplicates", () => {
    describe("success", () => {
        it("returns an empty map when every value is unique", () => {
            // Arrange
            const entries: DiscoveredValue[] = [
                { value: "core.a.v1", path: "a.ts" },
                { value: "core.b.v1", path: "b.ts" },
            ];

            // Act
            const duplicates = findDuplicates(entries);

            // Assert
            expect(duplicates.size).toBe(0);
        });

        it("returns the colliding paths when a value repeats across files", () => {
            // Arrange
            const repeatedValue = "core.duplicate.v1";
            const firstPath = "first.ts";
            const secondPath = "second.ts";
            const entries: DiscoveredValue[] = [
                { value: repeatedValue, path: firstPath },
                { value: repeatedValue, path: secondPath },
                { value: "core.unique.v1", path: "unique.ts" },
            ];

            // Act
            const duplicates = findDuplicates(entries);

            // Assert
            expect(Array.from(duplicates.entries())).toEqual([
                [repeatedValue, [firstPath, secondPath]],
            ]);
        });
    });
});
